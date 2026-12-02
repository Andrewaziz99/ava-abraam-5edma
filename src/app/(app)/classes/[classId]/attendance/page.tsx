"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { CategoryMultiSelect } from "@/components/CategoryMultiSelect";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import {
  buildMarks,
  countPresent,
  isDirty,
  isSelectableDate,
  pruneSelection,
  sameSelection,
  selectionKey,
  startingMarks,
  type Marks,
} from "@/lib/attendance";
import { useAuth } from "@/lib/auth-context";
import { cn, focusRing } from "@/lib/cn";
import { toggleCategory } from "@/lib/dashboard-filter";
import { listCategories, type CategoryItem } from "@/lib/data/categories";
import { getClass } from "@/lib/data/classes";
import { listMembers, type MemberItem } from "@/lib/data/members";
import { getExistingSessions, saveSessions } from "@/lib/data/sessions";
import { todayCairo, formatNumber } from "@/lib/dates";
import { dataErrorKey, type ErrorKey } from "@/lib/errors";
import { sortByName } from "@/lib/names";

type State =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; key: ErrorKey }
  | { status: "ready"; members: MemberItem[]; categories: CategoryItem[] };

/**
 * The last settled session lookup. `key` identifies the selection + date it answers, so "loading" is
 * derived (result missing or for another key), never set from an effect body.
 * `existing` maps each selected category to its saved marks, or null when no session exists yet.
 */
type SessionResult =
  | { key: string; status: "ready"; existing: Record<string, Marks | null> }
  | { key: string; status: "error"; errorKey: ErrorKey };

type Pending = { categoryIds: string[]; date: string };

const linkOutline = cn(
  "inline-flex h-11 items-center justify-center rounded-lg border border-input bg-card px-4 text-base font-semibold text-primary hover:bg-background",
  focusRing,
);

const fieldClass = cn(
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground disabled:opacity-50",
  focusRing,
);

/** Take / edit attendance (SCR-004, US-010, US-011). One session per class x category x date. */
export default function AttendancePage() {
  const t = useTranslations();
  const locale = useLocale();
  const toast = useToast();
  const auth = useAuth();
  const uid = auth.status === "signed-in" ? auth.user.uid : null;
  const { classId } = useParams<{ classId: string }>();

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // Computed once per mount so the max stays stable; a page left open past midnight reloads on navigation.
  const [today] = useState(() => todayCairo());
  // CR-002: selected category IDs (the first category by name is selected once the categories load).
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [date, setDate] = useState(today);

  const [result, setResult] = useState<SessionResult | null>(null);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [marks, setMarks] = useState<Marks>({});
  const [baseline, setBaseline] = useState<Marks>({});
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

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
        (result) => {
          if (cancelled) return;
          if (!result) {
            setState({ status: "not-found" });
            return;
          }
          const [members, categories] = result;
          // Default selection: the first category by name (locale at load time).
          const first = sortByName(categories, locale)[0]?.id ?? "";
          setSelectedIds((current) => {
            const kept = pruneSelection(
              current,
              categories.map((c) => c.id),
            );
            return kept.length > 0 || !first ? kept : [first];
          });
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
    // `locale` is read only for the default category; a language switch must not reload and drop unsaved marks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, uid, attempt]);

  // Display order follows the locale; the ID list (effect dependency) keeps the loaded order so it stays stable.
  const members = useMemo(() => (state.status === "ready" ? sortByName(state.members, locale) : []), [state, locale]);
  const memberIds = useMemo(() => (state.status === "ready" ? state.members.map((m) => m.id) : []), [state]);
  const categories = useMemo(
    () => (state.status === "ready" ? sortByName(state.categories, locale) : []),
    [state, locale],
  );

  // Selected categories that still exist; the string key keeps effect dependencies stable across locale changes.
  const selection = useMemo(
    () =>
      pruneSelection(
        selectedIds,
        categories.map((c) => c.id),
      ),
    [selectedIds, categories],
  );
  const selIds = useMemo(() => [...selection].sort().join(","), [selection]);
  const stateReady = state.status === "ready";
  // Identifies the lookup that answers the current choice (selection + date + reload counters).
  const sessionKey = `${selectionKey(selIds ? selIds.split(",") : [], date)}|${attempt}|${sessionAttempt}`;

  // The sessions for the selected categories and date. One category: its saved marks (or all-absent).
  // Several: nothing pre-filled; we only learn which sessions already exist (for the overwrite notice).
  useEffect(() => {
    if (!stateReady || !selIds || memberIds.length === 0) return;
    const ids = selIds.split(",");
    const key = `${selectionKey(ids, date)}|${attempt}|${sessionAttempt}`;
    let cancelled = false;
    getExistingSessions(classId, ids, date).then(
      (existing) => {
        if (cancelled) return;
        const initial = startingMarks(
          memberIds,
          ids.map((id) => existing[id] ?? null),
        );
        setMarks(initial);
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
  }, [stateReady, classId, selIds, date, memberIds, attempt, sessionAttempt]);

  // "Loading" is derived: no result yet for the current key.
  const current = selection.length > 0 && result?.key === sessionKey ? result : null;
  const sessionLoading = selection.length > 0 && current === null;
  const existing = current?.status === "ready" ? current.existing : null;
  const sessionReady = existing !== null;
  const dirty = sessionReady && isDirty(memberIds, marks, baseline);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  /** Changing the categories or the date: ask first when there are unsaved marks. */
  function requestChange(next: Pending) {
    if (sameSelection(next.categoryIds, selection) && next.date === date) return;
    if (dirty) {
      setPending(next);
      return;
    }
    applyChange(next);
  }

  function applyChange(next: Pending) {
    setSelectedIds(next.categoryIds);
    setDate(next.date);
  }

  function onDateChange(value: string) {
    // An empty or future value (typed by hand) is ignored; the field keeps the last valid date.
    if (!isSelectableDate(value, today)) return;
    requestChange({ categoryIds: selection, date: value });
  }

  function toggle(id: string) {
    if (saving) return;
    setMarks((m) => ({ ...m, [id]: !m[id] }));
  }

  async function onSave() {
    if (saving || !uid || !sessionReady || selection.length === 0) return;
    const toStore = buildMarks(memberIds, marks);
    const savedKey = sessionKey;
    const savedIds = selection;
    setSaving(true);
    try {
      await saveSessions(classId, uid, savedIds, date, toStore);
      setBaseline(toStore); // the baseline resets after a successful save
      setResult((r) =>
        r?.key === savedKey && r.status === "ready"
          ? { ...r, existing: Object.fromEntries(savedIds.map((id) => [id, toStore])) }
          : r,
      );
      toast.success(t("att.saveOk"));
    } catch {
      // The batch is atomic: nothing was written. Marks stay as they are; Save is enabled again.
      toast.error(t("att.saveErr"));
    } finally {
      setSaving(false);
    }
  }

  const base = `/classes/${encodeURIComponent(classId)}`;
  const header = <PageHeader title={t("att.title")} back={{ href: base, label: t("class.back") }} />;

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
            <Link href={`${base}/categories`} className={linkOutline}>
              {t("att.noCategoriesLink")}
            </Link>
          </div>
        )}
        {noMembers && (
          <div className="flex flex-col items-start gap-3">
            <Alert>{t("att.noMembers")}</Alert>
            <Link href={`${base}/members`} className={linkOutline}>
              {t("att.noMembersLink")}
            </Link>
          </div>
        )}
      </div>
    );
  }

  const present = countPresent(memberIds, marks);
  const total = memberIds.length;

  const selectedNames = categories.filter((c) => selection.includes(c.id)).map((c) => c.name);
  const summaryLabel =
    selection.length === 0
      ? t("att.selectCategory")
      : selection.length === 1
        ? (selectedNames[0] ?? "")
        : t("att.categoriesSelected", { n: formatNumber(selection.length) });
  // Several categories: which of them already have a saved session on this date (will be overwritten).
  const overwriteNames =
    selection.length > 1 && existing
      ? categories.filter((c) => selection.includes(c.id) && existing[c.id] != null).map((c) => c.name)
      : [];
  const singleSaved = selection.length === 1 && existing ? existing[selection[0] ?? ""] != null : false;

  return (
    <div className="flex flex-col gap-4">
      {header}

      <div className="grid grid-cols-2 gap-3">
        <CategoryMultiSelect
          className="col-span-2"
          label={t("att.category")}
          summary={summaryLabel}
          options={categories}
          selected={selection}
          disabled={saving}
          onToggle={(id) => requestChange({ categoryIds: toggleCategory(selection, id), date })}
        />
        <label className="col-span-2 flex min-w-0 flex-col gap-1 text-sm font-semibold">
          {t("att.date")}
          <input
            type="date"
            className={fieldClass}
            value={date}
            max={today}
            required
            disabled={saving}
            onChange={(e) => onDateChange(e.target.value)}
          />
        </label>
      </div>

      {selection.length === 0 && <p className="text-sm font-semibold text-danger">{t("att.selectCategoryHint")}</p>}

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
        <>
          {selection.length === 1 && (
            <p>
              <span
                className={cn(
                  "inline-block rounded-full border px-3 py-1 text-sm font-semibold",
                  singleSaved ? "border-success text-success" : "border-input text-muted-foreground",
                )}
              >
                {singleSaved ? t("att.saved") : t("att.new")}
              </span>
            </p>
          )}

          {overwriteNames.length > 0 && (
            <p
              role="status"
              className="rounded-lg border border-input bg-card p-3 text-sm font-semibold text-foreground"
            >
              <span aria-hidden="true">⚠ </span>
              {t("att.overwriteNotice", {
                names: new Intl.ListFormat(locale, { type: "conjunction" }).format(overwriteNames),
              })}
            </p>
          )}

          <ul className="overflow-hidden rounded-xl border border-border bg-card">
            {members.map((m) => {
              const isPresent = marks[m.id] === true;
              return (
                <li key={m.id} className="border-b border-border last:border-b-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isPresent}
                    disabled={saving}
                    onClick={() => toggle(m.id)}
                    className={cn(
                      "flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2 text-start text-base",
                      "hover:bg-background disabled:cursor-not-allowed",
                      focusRing,
                    )}
                  >
                    <span dir="auto" className="min-w-0 flex-1 break-words">
                      {m.name}
                    </span>
                    <span
                      className={cn(
                        "inline-flex min-w-24 shrink-0 items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold",
                        isPresent ? "bg-success text-white" : "border border-danger text-danger",
                      )}
                    >
                      <span aria-hidden="true">{isPresent ? "✓" : "✕"}</span>
                      {isPresent ? t("att.present") : t("att.absent")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {/* Sticky bar; the list's bottom padding keeps the last row visible above it. */}
      <div className="h-4" aria-hidden="true" />
      <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="text-base font-semibold" aria-live="polite">
          {t("att.counter", { p: formatNumber(present), n: formatNumber(total) })}
        </p>
        <Button loading={saving} disabled={!sessionReady || selection.length === 0} onClick={() => void onSave()}>
          {saving ? t("att.saving") : t("common.save")}
        </Button>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={t("att.discard.title")}
        confirmLabel={t("att.discard.ok")}
        cancelLabel={t("att.discard.keep")}
        destructive
        onConfirm={() => {
          if (pending) applyChange(pending);
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
