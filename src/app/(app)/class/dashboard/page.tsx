"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { CategoryMultiSelect } from "@/components/CategoryMultiSelect";
import { ClassIdGate } from "@/components/ClassIdGate";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { isIsoDate } from "@/lib/attendance";
import { useAuth } from "@/lib/auth-context";
import { cn, focusRing } from "@/lib/cn";
import { classHref } from "@/lib/class-url";
import { aggregate } from "@/lib/dashboard";
import {
  defaultRange,
  effectiveSelection,
  filterByCategories,
  rangeStatus,
  toggleCategory,
} from "@/lib/dashboard-filter";
import { listCategories, type CategoryItem } from "@/lib/data/categories";
import { getClass } from "@/lib/data/classes";
import { listMembers, type MemberItem } from "@/lib/data/members";
import { listSessions, type ListedSession } from "@/lib/data/sessions";
import { formatDate, formatNumber, todayCairo } from "@/lib/dates";
import { dataErrorKey, type ErrorKey } from "@/lib/errors";
import { sortByName } from "@/lib/names";

type BaseState =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; key: ErrorKey }
  | { status: "ready"; className: string; members: MemberItem[]; categories: CategoryItem[] };

/** The last settled query. `key` identifies the filter it answers, so "loading" is derived, never set. */
type QueryResult =
  | { key: string; status: "ready"; sessions: ListedSession[] }
  | { key: string; status: "error"; errorKey: ErrorKey };

const linkOutline = cn(
  "inline-flex h-11 items-center justify-center rounded-lg border border-input bg-card px-4 text-base font-semibold text-primary hover:bg-background",
  focusRing,
);

const fieldClass = cn(
  "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-base text-foreground disabled:opacity-50",
  focusRing,
);

/** Dashboard (SCR-005, US-012) at /class/dashboard?c=<id>. */
export default function DashboardPage() {
  return <ClassIdGate>{(classId) => <DashboardView classId={classId} />}</ClassIdGate>;
}

/** Filter by date range and category, per-member present / absent / %. */
function DashboardView({ classId }: { classId: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const auth = useAuth();
  const uid = auth.status === "signed-in" ? auth.user.uid : null;

  const [base, setBase] = useState<BaseState>({ status: "loading" });
  const [baseAttempt, setBaseAttempt] = useState(0);

  // Computed once per mount so the default range and the date max stay stable.
  const [today] = useState(() => todayCairo());
  const [from, setFrom] = useState(() => defaultRange(today).from);
  const [to, setTo] = useState(today);
  // CR-001: selected category IDs; empty = all categories. Filtering happens on the client, not in the query.
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [result, setResult] = useState<QueryResult | null>(null);
  const [queryAttempt, setQueryAttempt] = useState(0);

  // Class, members and categories (the class is read first: foreign or missing = "Class not found").
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getClass(classId)
      .then((c) => {
        if (!c) return null;
        return Promise.all([listMembers(classId, uid), listCategories(classId, uid)]).then(
          ([members, categories]) => ({ className: c.name, members, categories }),
        );
      })
      .then(
        (loaded) => {
          if (cancelled) return;
          setBase(loaded ? { status: "ready", ...loaded } : { status: "not-found" });
        },
        (error: unknown) => {
          if (cancelled) return;
          const key = dataErrorKey(error);
          setBase(key === "class.notFound" ? { status: "not-found" } : { status: "error", key });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [classId, uid, baseAttempt]);

  const baseReady = base.status === "ready";
  const rangeOk = rangeStatus(from, to) === "ok";
  const queryKey = `${from}|${to}|${queryAttempt}`;

  // One query per filter change; skipped while the range is invalid (the previous results stay).
  useEffect(() => {
    if (!uid || !baseReady || !rangeOk) return;
    let cancelled = false;
    listSessions(classId, uid, from, to).then(
      (sessions) => {
        if (!cancelled) setResult({ key: queryKey, status: "ready", sessions });
      },
      (error: unknown) => {
        if (cancelled) return;
        const key = dataErrorKey(error);
        setResult({ key: queryKey, status: "error", errorKey: key === "class.notFound" ? "err.unknown" : key });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [classId, uid, baseReady, rangeOk, from, to, queryKey]);

  const members = base.status === "ready" ? base.members : null;
  const categories = useMemo(
    () => (base.status === "ready" ? sortByName(base.categories, locale) : []),
    [base, locale],
  );
  // A selected category that no longer exists is dropped (derived, no effect needed).
  const selection = useMemo(
    () =>
      effectiveSelection(
        selectedIds,
        categories.map((c) => c.id),
      ),
    [selectedIds, categories],
  );
  const aggregated = useMemo(
    () =>
      members && result?.status === "ready"
        ? aggregate(members, filterByCategories(result.sessions, selection), locale)
        : null,
    [members, result, selection, locale],
  );

  const loading = baseReady && rangeOk && result?.key !== queryKey;
  const queryError = rangeOk && result?.status === "error" && result.key === queryKey ? result.errorKey : null;
  const hasSessions = aggregated !== null && aggregated.sessionCount > 0;
  const canExport = rangeOk && !loading && hasSessions;

  function onDateChange(setter: (value: string) => void, value: string) {
    // An empty or impossible value (cleared or typed by hand) is ignored; the field keeps the last valid date.
    if (isIsoDate(value)) setter(value);
  }

  const selectedNames = categories.filter((c) => selection.includes(c.id)).map((c) => c.name);
  const categoryLabel =
    selectedNames.length === 0 ? t("dash.allCategories") : new Intl.ListFormat(locale, { type: "conjunction" }).format(selectedNames);
  const summaryLabel =
    selection.length === 0 ? t("dash.allCategories") : t("dash.categoriesSelected", { n: formatNumber(selection.length) });

  /** SCR-005: the document title becomes the PDF file name, then the browser's print dialog opens. */
  function onExport() {
    if (!canExport || base.status !== "ready") return;
    const previousTitle = document.title;
    const safeClass = base.className.replace(/[\\/:*?"<>|]+/g, "-").trim();
    document.title = `5edma-${safeClass}-${from}-${to}`;
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  }

  function retryBase() {
    setBase({ status: "loading" });
    setBaseAttempt((n) => n + 1);
  }

  const backHref = classHref(classId);
  const header = <PageHeader title={t("dash.title")} back={{ href: backHref, label: t("class.back") }} />;

  if (base.status === "loading") {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <span className="sr-only">{t("common.loading")}</span>
        <div aria-hidden="true" className="flex flex-col gap-2">
          <div className="h-8 w-2/3 rounded-lg bg-border/60 motion-safe:animate-pulse" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded-xl bg-border/60 motion-safe:animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (base.status === "not-found") {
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

  if (base.status === "error") {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <div className="flex flex-col items-start gap-3">
          <Alert>{t(base.key)}</Alert>
          <Button variant="outline" onClick={retryBase}>
            {t("common.retry")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Print-only report header (SCR-006). Dates are DD/MM/YYYY; the app name is part of print.title. */}
      <div className="hidden border-b-[0.5pt] border-black pb-3 print:block">
        <p className="text-[16pt] leading-snug font-bold">{t("print.title")}</p>
        <p className="mt-1 text-[11pt]">
          {t("print.class")}: <bdi className="font-semibold">{base.className}</bdi>
          {"  "}
          {t("print.category")}: <bdi className="font-semibold">{categoryLabel}</bdi>
        </p>
        <p className="text-[11pt]">
          {t("print.period")}:{" "}
          <bdi>
            {rangeOk ? `${formatDate(from)} – ${formatDate(to)}` : ""}
          </bdi>
        </p>
        <p className="text-[11pt]">
          {t("print.printedOn")}: <bdi>{formatDate(today)}</bdi>
          {aggregated && (
            <>
              {"  "}
              {t("dash.sessions", { n: formatNumber(aggregated.sessionCount) })}
            </>
          )}
        </p>
      </div>

      <div className="flex flex-col gap-4 print:hidden">
        <PageHeader
          title={t("dash.title")}
          back={{ href: backHref, label: t("class.back") }}
          actions={
            <Button variant="outline" disabled={!canExport} onClick={onExport}>
              {t("dash.export")}
            </Button>
          }
        />
        <p dir="auto" className="-mt-2 text-base break-words text-muted-foreground">
          {base.className}
        </p>
        {aggregated && aggregated.sessionCount === 0 && !loading && (
          <p className="-mt-2 text-sm text-muted-foreground">{t("dash.exportDisabled")}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 print:hidden">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
          {t("dash.from")}
          <input
            type="date"
            className={fieldClass}
            value={from}
            max={today}
            required
            aria-invalid={!rangeOk || undefined}
            aria-describedby={rangeOk ? undefined : "dash-range-error"}
            onChange={(e) => onDateChange(setFrom, e.target.value)}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
          {t("dash.to")}
          <input
            type="date"
            className={fieldClass}
            value={to}
            max={today}
            required
            aria-invalid={!rangeOk || undefined}
            aria-describedby={rangeOk ? undefined : "dash-range-error"}
            onChange={(e) => onDateChange(setTo, e.target.value)}
          />
        </label>
        <CategoryMultiSelect
          className="col-span-2 sm:col-span-2"
          label={t("att.category")}
          summary={summaryLabel}
          options={categories}
          selected={selection}
          onToggle={(id) => setSelectedIds(toggleCategory(selection, id))}
          clear={{ label: t("dash.allCategories"), onClear: () => setSelectedIds([]) }}
        />
        {!rangeOk && (
          <p id="dash-range-error" role="alert" className="col-span-2 text-sm font-semibold text-danger">
            <span aria-hidden="true">⚠ </span>
            {t("dash.rangeError")}
          </p>
        )}
      </div>

      {loading && (
        <div aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">{t("common.loading")}</span>
          <div aria-hidden="true" className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-border/60 motion-safe:animate-pulse" />
            ))}
          </div>
        </div>
      )}

      {queryError && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t(queryError)}</Alert>
          <Button variant="outline" onClick={() => setQueryAttempt((n) => n + 1)}>
            {t("common.retry")}
          </Button>
        </div>
      )}

      {!loading && !queryError && aggregated && (
        <>
          <p className="text-base font-semibold print:hidden" aria-live="polite">
            {t("dash.sessions", { n: formatNumber(aggregated.sessionCount) })}
          </p>

          {aggregated.sessionCount === 0 ? (
            <EmptyState title={t("dash.empty")} />
          ) : aggregated.rows.length === 0 ? (
            <EmptyState title={t("att.noMembers")} />
          ) : (
            // Scrollable region: focusable so keyboard users can scroll it (the only allowed horizontal scroll).
            <div
              role="region"
              aria-label={t("dash.title")}
              tabIndex={0}
              className={cn(
                "print-report overflow-x-auto rounded-xl border border-border bg-card print:overflow-visible print:rounded-none print:border-0 print:bg-transparent",
                focusRing,
              )}
            >
              <table className="w-full min-w-[22rem] border-collapse text-base print:min-w-0">
                <caption className="sr-only">{t("dash.title")}</caption>
                <thead>
                  <tr className="border-b border-border bg-background text-sm">
                    <th scope="col" className="px-3 py-2 text-start font-semibold">
                      {t("dash.col.name")}
                    </th>
                    <th scope="col" className="px-3 py-2 text-end font-semibold whitespace-nowrap">
                      {t("dash.col.present")}
                    </th>
                    <th scope="col" className="px-3 py-2 text-end font-semibold whitespace-nowrap">
                      {t("dash.col.absent")}
                    </th>
                    <th scope="col" className="px-3 py-2 text-end font-semibold whitespace-nowrap">
                      {t("dash.col.pct")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {aggregated.rows.map((r) => (
                    <tr key={r.id} className="border-b border-border last:border-b-0">
                      {/* max-w-0 + w-full lets the name column take the leftover width and truncate. */}
                      <td dir="auto" title={r.name} className="w-full max-w-0 truncate px-3 py-3 text-start print:max-w-none print:overflow-visible print:break-words print:whitespace-normal">
                        {r.name}
                      </td>
                      <td className="px-3 py-3 text-end tabular-nums">{formatNumber(r.present)}</td>
                      <td className="px-3 py-3 text-end tabular-nums">{formatNumber(r.absent)}</td>
                      <td className="px-3 py-3 text-end font-semibold tabular-nums whitespace-nowrap">
                        {r.pct === null ? "–" : `${formatNumber(r.pct)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
