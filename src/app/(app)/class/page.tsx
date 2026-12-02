"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { ClassIdGate } from "@/components/ClassIdGate";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { cn, focusRing } from "@/lib/cn";
import { classHref } from "@/lib/class-url";
import { getClass } from "@/lib/data/classes";
import { dataErrorKey, type ErrorKey } from "@/lib/errors";

type State =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; key: ErrorKey }
  | { status: "ready"; name: string };

const linkBase = cn(
  "inline-flex min-h-12 items-center justify-center rounded-lg px-4 py-2 text-center text-base font-semibold transition-colors",
  focusRing,
);
const linkPrimary = cn(linkBase, "bg-primary text-primary-foreground hover:bg-primary-hover");
const linkOutline = cn(linkBase, "border border-input bg-card text-primary hover:bg-background");

/**
 * SCR-003 class hub (US-005) at /class?c=<id>. Links to Members, Categories, Attendance and Dashboard.
 * A class that is missing or not yours reads as permission-denied and shows "Class not found".
 */
export default function ClassHubPage() {
  return <ClassIdGate>{(classId) => <ClassHub classId={classId} />}</ClassIdGate>;
}

function ClassHub({ classId }: { classId: string }) {
  const t = useTranslations();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getClass(classId).then(
      (c) => {
        if (!cancelled) setState(c ? { status: "ready", name: c.name } : { status: "not-found" });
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
  }, [classId, attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  if (state.status === "loading") {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <span className="sr-only">{t("common.loading")}</span>
        <div aria-hidden="true" className="flex flex-col gap-4">
          <div className="h-8 w-2/3 rounded-lg bg-border/60 motion-safe:animate-pulse" />
          <div className="h-12 rounded-lg bg-border/60 motion-safe:animate-pulse" />
          <div className="h-12 rounded-lg bg-border/60 motion-safe:animate-pulse" />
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
      <div className="flex flex-col items-start gap-3">
        <Alert>{t(state.key)}</Alert>
        <Button variant="outline" onClick={retry}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={state.name} back={{ href: "/classes", label: t("class.back") }} />
      <nav className="grid grid-cols-2 gap-3">
        <Link href={classHref(classId, "attendance")} className={linkPrimary}>
          {t("class.takeAttendance")}
        </Link>
        <Link href={classHref(classId, "dashboard")} className={linkOutline}>
          {t("class.dashboard")}
        </Link>
        <Link href={classHref(classId, "members")} className={linkOutline}>
          {t("tabs.members")}
        </Link>
        <Link href={classHref(classId, "categories")} className={linkOutline}>
          {t("tabs.categories")}
        </Link>
      </nav>
    </div>
  );
}
