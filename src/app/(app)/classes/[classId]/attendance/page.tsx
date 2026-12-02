"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { buildMarks, countPresent, initialMarks, isDirty, isSelectableDate, type Marks } from "@/lib/attendance";
import { useAuth } from "@/lib/auth-context";
import { cn, focusRing } from "@/lib/cn";
import { listCategories, type CategoryItem } from "@/lib/data/categories";
import { getClass } from "@/lib/data/classes";
import { listMembers, type MemberItem } from "@/lib/data/members";
import { getSessionMarks, saveSession } from "@/lib/data/sessions";
import { todayCairo, formatNumber } from "@/lib/dates";
import { dataErrorKey, type ErrorKey } from "@/lib/errors";
import { sortByName } from "@/lib/names";

type State =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; key: ErrorKey }
  | { status: "ready"; members: MemberItem[]; categories: CategoryItem[] };

type SessionState =
  | { status: "loading" }
  | { status: "error"; key: ErrorKey }
  | { status: "ready"; saved: boolean };

type Pending = { categoryId: string; date: string };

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
  const [categoryId, setCategoryId] = useState("");
  const [date, setDate] = useState(today);

  const [session, setSession] = useState<SessionState>({ status: "loading" });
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
          setCategoryId((current) => (categories.some((c) => c.id === current) ? current : first));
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

  // The session for the selected category and date: load saved marks, or default everyone to absent.
  useEffect(() => {
    if (state.status !== "ready" || !categoryId || memberIds.length === 0) return;
    let cancelled = false;
    setSession({ status: "loading" });
    getSessionMarks(classId, categoryId, date).then(
      (saved) => {
        if (cancelled) return;
        const initial = initialMarks(memberIds, saved);
        setMarks(initial);
        setBaseline(initial);
        setSession({ status: "ready", saved: saved !== null });
      },
      (error: unknown) => {
        if (cancelled) return;
        const key = dataErrorKey(error);
        setSession({ status: "error", key: key === "class.notFound" ? "err.unknown" : key });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [state, classId, categoryId, date, memberIds, sessionAttempt]);

  const dirty = session.status === "ready" && isDirty(memberIds, marks, baseline);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  /** Switching category or date: ask first when there are unsaved marks. */
  function requestChange(next: Pending) {
    if (next.categoryId === categoryId && next.date === date) return;
    if (dirty) {
      setPending(next);
      return;
    }
    applyChange(next);
  }

  function applyChange(next: Pending) {
    setCategoryId(next.categoryId);
    setDate(next.date);
  }

  function onDateChange(value: string) {
    // An empty or future value (typed by hand) is ignored; the field keeps the last valid date.
    if (!isSelectableDate(value, today)) return;
    requestChange({ categoryId, date: value });
  }

  function toggle(id: string) {
    if (saving) return;
    setMarks((m) => ({ ...m, [id]: !m[id] }));
  }

  async function onSave() {
    if (saving || !uid || session.status !== "ready" || !categoryId) return;
    const toStore = buildMarks(memberIds, marks);
    setSaving(true);
    try {
      await saveSession(classId, uid, categoryId, date, toStore);
      setBaseline(toStore);
      setSession({ status: "ready", saved: true });
      toast.success(t("att.saveOk"));
    } catch {
      toast.error(t("att.saveErr")); // marks stay as they are; Save is enabled again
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
  const sessionReady = session.status === "ready";

  return (
    <div className="flex flex-col gap-4">
      {header}

      <div className="grid grid-cols-2 gap-3">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
          {t("att.category")}
          <select
            className={fieldClass}
            value={categoryId}
            disabled={saving}
            onChange={(e) => requestChange({ categoryId: e.target.value, date })}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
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

      {session.status === "loading" && (
        <div aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">{t("common.loading")}</span>
          <div aria-hidden="true" className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-border/60 motion-safe:animate-pulse" />
            ))}
          </div>
        </div>
      )}

      {session.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t(session.key)}</Alert>
          <Button variant="outline" onClick={() => setSessionAttempt((n) => n + 1)}>
            {t("common.retry")}
          </Button>
        </div>
      )}

      {session.status === "ready" && (
        <>
          <p>
            <span
              className={cn(
                "inline-block rounded-full border px-3 py-1 text-sm font-semibold",
                session.saved ? "border-success text-success" : "border-input text-muted-foreground",
              )}
            >
              {session.saved ? t("att.saved") : t("att.new")}
            </span>
          </p>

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
        <Button loading={saving} disabled={!sessionReady} onClick={() => void onSave()}>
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
