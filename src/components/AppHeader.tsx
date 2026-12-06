"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { logOut } from "@/lib/auth";
import { cn, focusRing } from "@/lib/cn";
import { useToast } from "./Toast";
import { Button } from "./Button";
import { LanguageSwitch } from "./LanguageSwitch";

/** Sticky app header (design-spec "App header"): name at the start; language + Log out at the end. */
export function AppHeader() {
  const t = useTranslations();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function onLogout() {
    setBusy(true);
    try {
      await logOut();
      // BUG-008: hard navigation (replace, so Back cannot return to an app page). A full page load drops the
      // in-memory Firestore cache, so the next user on this tab never sees the previous user's data.
      window.location.replace("/login");
    } catch {
      toast.error(t("err.unknown"));
      setBusy(false);
    }
  }

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-border bg-card px-4 print:hidden">
      <Link
        href="/classes"
        className={cn(
          "inline-flex min-h-11 flex-1 items-center rounded-lg text-lg font-bold text-primary",
          focusRing,
        )}
      >
        {t("app.name")}
      </Link>
      <LanguageSwitch />
      {/* data-unsaved-guard: the attendance screen asks before discarding unsaved marks (BUG-001). */}
      <Button variant="ghost" onClick={onLogout} loading={busy} aria-label={t("auth.logout")} data-unsaved-guard>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5 rtl:-scale-x-100"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5M21 12H9" />
        </svg>
        <span className="hidden sm:inline">{t("auth.logout")}</span>
      </Button>
    </header>
  );
}
