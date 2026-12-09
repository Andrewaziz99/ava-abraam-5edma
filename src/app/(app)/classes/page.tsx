"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { CreateClassDialog } from "@/components/CreateClassDialog";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth-context";
import { cn, focusRing } from "@/lib/cn";
import { classHref } from "@/lib/class-url";
import { listClasses, type ClassItem } from "@/lib/data/classes";
import { sortByName } from "@/lib/names";
import { useSync } from "@/lib/sync";

type State = { status: "loading" } | { status: "error" } | { status: "ready"; classes: ClassItem[] };

/** SCR-002 My classes (US-004, US-005): own classes only, locale-sorted, with an empty state. */
export default function ClassesPage() {
  const t = useTranslations();
  const locale = useLocale();
  const auth = useAuth();
  const uid = auth.status === "signed-in" ? auth.user.uid : null;

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [creating, setCreating] = useState(false);
  // Changes after an acknowledged or rolled-back write (ADR-002 §2): refetch so a rejected create disappears.
  const { dataVersion } = useSync();

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    listClasses(uid).then(
      (classes) => {
        if (!cancelled) setState({ status: "ready", classes });
      },
      () => {
        // A failed background refetch keeps the list that is on screen.
        if (!cancelled) setState((s) => (s.status === "ready" ? s : { status: "error" }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [uid, attempt, dataVersion]);

  const sorted = useMemo(
    () => (state.status === "ready" ? sortByName(state.classes, locale) : []),
    [state, locale],
  );

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  const hasClasses = state.status === "ready" && sorted.length > 0;
  const createButton = <Button onClick={() => setCreating(true)}>{t("classes.create")}</Button>;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("classes.title")} actions={hasClasses ? createButton : undefined} />

      {state.status === "loading" && (
        <div aria-busy="true">
          <span className="sr-only">{t("common.loading")}</span>
          <div aria-hidden="true" className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-border/60 motion-safe:animate-pulse" />
            ))}
          </div>
        </div>
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t("classes.loadError")}</Alert>
          <Button variant="outline" onClick={retry}>
            {t("common.retry")}
          </Button>
        </div>
      )}

      {state.status === "ready" && sorted.length === 0 && (
        <EmptyState
          icon={<FolderIcon />}
          title={t("classes.empty.title")}
          body={t("classes.empty.body")}
          action={createButton}
        />
      )}

      {hasClasses && (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {sorted.map((c) => (
            <li key={c.id} className="border-b border-border last:border-b-0">
              <Link
                href={classHref(c.id)}
                className={cn("flex min-h-14 items-center gap-2 px-4 py-2 text-base hover:bg-background", focusRing)}
              >
                <span dir="auto" className="min-w-0 flex-1 break-words">
                  {c.name}
                </span>
                {/* Points to the end side: right in LTR, mirrored to the left in RTL. */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CreateClassDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

function FolderIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}
