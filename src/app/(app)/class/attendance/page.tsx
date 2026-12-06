"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { ClassIdGate } from "@/components/ClassIdGate";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import {
  buildGrid,
  countChecked,
  isGridDirty,
  isSelectableDate,
  MIN_DATE,
  sessionsToWrite,
  toggleCell,
  type Grid,
  type Marks,
} from "@/lib/attendance";
import { useAuth } from "@/lib/auth-context";
import { cn, focusRing } from "@/lib/cn";
import { classHref } from "@/lib/class-url";
import { listCategories, type CategoryItem } from "@/lib/data/categories";
import { getClass } from "@/lib/data/classes";
import { listMembers, type MemberItem } from "@/lib/data/members";
import { confirmPendingSave, getExistingSessions, saveSessions } from "@/lib/data/sessions";
import { todayCairo, formatDate, formatNumber } from "@/lib/dates";
import { SAVE_UNCONFIRMED_CODE, dataErrorKey, errorCode, type ErrorKey } from "@/lib/errors";
import { sortByName } from "@/lib/names";
import { useUnsavedGuard } from "@/lib/use-unsaved-guard";

type State =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; key: ErrorKey }
  | { status: "ready"; members: MemberItem[]; categories: CategoryItem[] };

/**
 * The last settled lookup of the saved sessions. `key` identifies the date (and reload counters) it answers,
 * so "loading" is derived (result missing or for another key), never set from an effect body.
 * `existing` maps every category of the class to its saved marks, or null when no session exists on that date.
 */
type SessionResult =
  | { key: string; status: "ready"; existing: Record<string, Marks | null> }
  | { key: string; status: "error"; errorKey: ErrorKey };

const linkOutline = cn(
  "inline-flex h-11 items-center justify-center rounded-lg border border-input bg-card px-4 text-base font-semibold text-primary hover:bg-background",
  focusRing,
);

const fieldClass = cn(
  "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-base text-foreground disabled:opacity-50",
  focusRing,
);

/** Take / edit attendance (SCR-004, US-010, US-011) at /class/attendance?c=<id>. */
export default function AttendancePage() {
  return <ClassIdGate>{(classId) => <AttendanceView classId={classId} />}</ClassIdGate>;
}

/** One session per class x category x date; the screen edits all categories of one date at once (CR-005). */
function AttendanceView({ classId }: { classId: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const toast = useToast();
  const auth = useAuth();
  const uid = auth.status === "signed-in" ? auth.user.uid : null;

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // Computed once per mount so the max stays stable; a page left open past midnight reloads on navigation.
  const [today] = useState(() => todayCairo());
  const [date, setDate] = useState(today);

  const [result, setResult] = useState<SessionResult | null>(null);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [grid, setGrid] = useState<Grid>({});
  const [baseline, setBaseline] = useState<Grid>({});
  const [saving, setSaving] = useState(false);
  const [pendingDate, setPendingDate] = useState<string | null>(null);

  // Class, members and categories.
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getClass(classId)
      .then((c) => {
        if (!c) return null;
        return Promise.all([listMembers(classId, uid), listCategories(classId, uid)]);
      })
      .then(
        (loaded) => {
          if (cancelled) return;
          if (!loaded) {
            setState({ status: "not-found" });
            return;
          }
          const [members, categories] = loaded;
          setState({ status: "ready", members, categories });
        },
        (error: unknown) => {
          if (cancelled) return;
          const key = dataErrorKey(error);
          setState(key === "class.notFound" ? { status: "not-found" } : { status: "error", key });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [classId, uid, attempt]);

  // Display order follows the locale; the ID lists (effect dependencies) keep the loaded order so they stay stable.
  const members = useMemo(() => (state.status === "ready" ? sortByName(state.members, locale) : []), [state, locale]);
  const memberIds = useMemo(() => (state.status === "ready" ? state.members.map((m) => m.id) : []), [state]);
  const categories = useMemo(
    () => (state.status === "ready" ? sortByName(state.categories, locale) : []),
    [state, locale],
  );
  const categoryIds = useMemo(() => (state.status === "ready" ? state.categories.map((c) => c.id) : []), [state]);
  const stateReady = state.status === "ready";
  // Identifies the lookup that answers the current date (plus reload counters).
  const sessionKey = `${date}|${attempt}|${sessionAttempt}`;
  // Latest key, readable from async callbacks (BUG-004) to drop answers that belong to another date.
  const keyRef = useRef(sessionKey);
  useEffect(() => {
    keyRef.current = sessionKey;
  }, [sessionKey]);

  // The saved sessions of ALL categories for the chosen date prefill the grid.
  useEffect(() => {
    if (!stateReady || categoryIds.length === 0 || memberIds.length === 0) return;
    const key = `${date}|${attempt}|${sessionAttempt}`;
    let cancelled = false;
    getExistingSessions(classId, categoryIds, date).then(
      (existing) => {
        if (cancelled) return;
        const initial = buildGrid(memberIds, categoryIds, existing);
        setGrid(initial);
        setBaseline(initial);
        setResult({ key, status: "ready", existing });
      },
      (error: unknown) => {
        if (cancelled) return;
        const errorKey = dataErrorKey(error);
        setResult({ key, status: "error", errorKey: errorKey === "class.notFound" ? "err.unknown" : errorKey });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [stateReady, classId, categoryIds, memberIds, date, attempt, sessionAttempt]);

  // "Loading" is derived: no result yet for the current key.
  const current = result?.key === sessionKey ? result : null;
  const sessionLoading = current === null;
  const existing = current?.status === "ready" ? current.existing : null;
  const sessionReady = existing !== null;
  const dirty = sessionReady && isGridDirty(memberIds, categoryIds, grid, baseline);
  const toWrite = existing ? sessionsToWrite(memberIds, categoryIds, grid, existing) : {};
  const nothingToSave = Object.keys(toWrite).length === 0;
  // BUG-001: unsaved marks are protected against leaving the screen (links, Log out, Back, reload, tab close).
  const leaveGuard = useUnsavedGuard(dirty);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  /** Changing the date: ask first when there are unsaved marks. */
  function onDateChange(value: string) {
    // BUG-005: only a finished date acts. Empty, future, or half-typed values (year 0002, 0020, 0202...) are
    // ignored, so no dialog and no reads fire while typing; the field keeps the last valid date.
    if (!isSelectableDate(value, today) || value === date) return;
    if (dirty) {
      setPendingDate(value);
      return;
    }
    setDate(value);
  }

  function toggle(categoryId: string, memberId: string) {
    if (saving) return;
    setGrid((g) => toggleCell(g, categoryId, memberId));
  }

  async function onSave() {
    if (saving || !uid || !existing || nothingToSave || sessionLoading) return;
    const sessions = toWrite;
    const savedKey = sessionKey;
    const savedGrid = buildGrid(memberIds, categoryIds, grid);
    setSaving(true);
    try {
      await saveSessions(classId, uid, date, sessions);
      setBaseline(savedGrid); // the baseline resets after a successful save
      setResult((r) =>
        r?.key === savedKey && r.status === "ready" ? { ...r, existing: { ...r.existing, ...sessions } } : r,
      );
      toast.success(t("att.saveOk"));
    } catch (e) {
      // Marks stay as they are; Save is enabled again.
      if (errorCode(e) === SAVE_UNCONFIRMED_CODE) {
        // BUG-004: no answer in time. The batch may still be committed, so do not say "not saved".
        toast.error(t("att.saveUnconfirmed"));
        void reconcileAfterTimeout(savedKey, savedGrid);
      } else {
        // Offline pre-check or a rejected batch: atomic, nothing was written.
        toast.error(t("att.saveErr"));
      }
    } finally {
      setSaving(false);
    }
  }

  /**
   * BUG-004: waits until the SDK has delivered or dropped the queued batch, then reads what is stored.
   * Only the baseline and the saved-state are replaced; the marks on screen are never touched, so the grid
   * is clean when the batch was committed and stays dirty (marks kept) when it was not.
   */
  async function reconcileAfterTimeout(savedKey: string, savedGrid: Grid) {
    try {
      const fresh = await confirmPendingSave(classId, categoryIds, date);
      if (keyRef.current !== savedKey) return; // another date is on screen now
      const stored = buildGrid(memberIds, categoryIds, fresh);
      setBaseline(stored);
      setResult((r) => (r?.key === savedKey && r.status === "ready" ? { ...r, existing: fresh } : r));
      if (isGridDirty(memberIds, categoryIds, savedGrid, stored)) toast.error(t("att.saveErr"));
      else toast.success(t("att.saveOk"));
    } catch {
      // Still unknown (e.g. read failed): leave the screen as it is; the user can press Save again.
    }
  }

  const header = (
    <PageHeader title={t("att.title")} back={{ href: classHref(classId), label: t("class.backToClass") }} />
  );;

  if (state.status === "loading") {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <span className="sr-only">{t("common.loading")}</span>
        <div aria-hidden="true" className="flex flex-col gap-2">
          <div className="h-8 w-2/3 rounded-lg bg-border/60 motion-safe:animate-pulse" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-border/60 motion-safe:animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (state.status === "not-found") {
    return (
      <EmptyState
        title={t("class.notFound")}
        action={
          <Link href="/classes" className={linkOutline}>
            {t("class.back")}
          </Link>
        }
      />
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <div className="flex flex-col items-start gap-3">
          <Alert>{t(state.key)}</Alert>
          <Button variant="outline" onClick={retry}>
            {t("common.retry")}
          </Button>
        </div>
      </div>
    );
  }

  const noCategories = categories.length === 0;
  const noMembers = members.length === 0;

  if (noCategories || noMembers) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        {noCategories && (
          <div className="flex flex-col items-start gap-3">
            <Alert>{t("att.noCategories")}</Alert>
            <Link href={classHref(classId, "categories")} className={linkOutline}>
              {t("att.noCategoriesLink")}
            </Link>
          </div>
        )}
        {noMembers && (
          <div className="flex flex-col items-start gap-3">
            <Alert>{t("att.noMembers")}</Alert>
            <Link href={classHref(classId, "members")} className={linkOutline}>
              {t("att.noMembersLink")}
            </Link>
          </div>
        )}
      </div>
    );
  }

  const checked = countChecked(memberIds, categoryIds, grid);

  return (
    <div className="flex flex-col gap-4">
      {header}

      <div className="flex min-w-0 flex-col gap-1">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
          {t("att.date")}
          <input
            type="date"
            className={fieldClass}
            value={date}
            min={MIN_DATE}
            max={today}
            required
            disabled={saving}
            onChange={(e) => onDateChange(e.target.value)}
          />
        </label>
        {/* BUG-009: the native field follows the device format and digits; this line is always DD/MM/YYYY, 0-9. */}
        <p dir="ltr" className="text-sm text-muted-foreground tabular-nums" data-testid="att-date-text">
          <bdi>{formatDate(date)}</bdi>
        </p>
      </div>

      {sessionLoading && (
        <div aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">{t("common.loading")}</span>
          <div aria-hidden="true" className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-border/60 motion-safe:animate-pulse" />
            ))}
          </div>
        </div>
      )}

      {current?.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t(current.errorKey)}</Alert>
          <Button variant="outline" onClick={() => setSessionAttempt((n) => n + 1)}>
            {t("common.retry")}
          </Button>
        </div>
      )}

      {sessionReady && (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {members.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0">
              <span dir="auto" className="min-w-0 break-words text-base font-semibold">
                {m.name}
              </span>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const isChecked = grid[c.id]?.[m.id] === true;
                  return (
                    <label
                      key={c.id}
                      className={cn(
                        "inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold",
                        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                        isChecked ? "border-success bg-success text-white" : "border-input bg-card text-foreground",
                        saving && "cursor-not-allowed opacity-50",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={isChecked}
                        disabled={saving}
                        aria-label={t("att.chipLabel", { member: m.name, category: c.name })}
                        onChange={() => toggle(c.id, m.id)}
                      />
                      <span aria-hidden="true">{isChecked ? "✓" : "○"}</span>
                      <span dir="auto" className="min-w-0 break-words">
                        {c.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Sticky bar; the list's bottom padding keeps the last row visible above it. */}
      <div className="h-4" aria-hidden="true" />
      <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="text-base font-semibold" aria-live="polite">
          {t("att.counter", { n: formatNumber(checked) })}
        </p>
        <Button loading={saving} disabled={!sessionReady || sessionLoading || nothingToSave} onClick={() => void onSave()}>
          {saving ? t("att.saving") : t("common.save")}
        </Button>
      </div>

      <ConfirmDialog
        open={pendingDate !== null}
        title={t("att.discard.title")}
        confirmLabel={t("att.discard.ok")}
        cancelLabel={t("att.discard.keep")}
        destructive
        onConfirm={() => {
          if (pendingDate) setDate(pendingDate);
          setPendingDate(null);
        }}
        onCancel={() => setPendingDate(null)}
      />

      {/* BUG-001: leaving through a link, Log out or the Back button while marks are unsaved. */}
      <ConfirmDialog
        open={leaveGuard.open}
        title={t("att.discard.title")}
        confirmLabel={t("att.discard.ok")}
        cancelLabel={t("att.discard.keep")}
        destructive
        onConfirm={leaveGuard.confirm}
        onCancel={leaveGuard.cancel}
      />
    </div>
  );
}
