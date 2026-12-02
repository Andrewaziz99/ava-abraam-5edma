"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/EmptyState";
import { cn, focusRing } from "@/lib/cn";
import { useClassId } from "@/lib/use-class-id";

function Skeleton() {
  const t = useTranslations();
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">{t("common.loading")}</span>
      <div aria-hidden="true" className="flex flex-col gap-2">
        <div className="h-8 w-2/3 rounded-lg bg-border/60 motion-safe:animate-pulse" />
        <div className="h-12 rounded-lg bg-border/60 motion-safe:animate-pulse" />
        <div className="h-12 rounded-lg bg-border/60 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

function Gate({ children }: { children: (classId: string) => ReactNode }) {
  const t = useTranslations();
  const classId = useClassId();
  if (!classId) {
    // Missing or malformed id: "Class not found", and no Firestore query is made.
    return (
      <EmptyState
        title={t("class.notFound")}
        action={
          <Link
            href="/classes"
            className={cn(
              "inline-flex h-12 items-center justify-center rounded-lg border border-input bg-card px-4 text-base font-semibold text-primary hover:bg-background",
              focusRing,
            )}
          >
            {t("class.back")}
          </Link>
        }
      />
    );
  }
  return <>{children(classId)}</>;
}

/**
 * Wraps a class screen: reads `?c=<id>` inside the required <Suspense> boundary and renders
 * "Class not found" for a missing or malformed id. The screen itself only sees a valid id.
 */
export function ClassIdGate({ children }: { children: (classId: string) => ReactNode }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
