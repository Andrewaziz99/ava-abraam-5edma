"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { flushPendingWrites, logOut } from "@/lib/auth";
import { cn, focusRing } from "@/lib/cn";
import { planAfterFlush, planLogout } from "@/lib/session-wipe";
import { useSync } from "@/lib/sync";
import { getSyncTracker } from "@/lib/sync/tracker";
import { useToast } from "./Toast";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { LanguageSwitch } from "./LanguageSwitch";

/** Sticky app header (design-spec "App header"): name at the start; language + Log out at the end. */
export function AppHeader() {
  const t = useTranslations();
  const toast = useToast();
  const sync = useSync();
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  /** Wipes the device and signs out. Only called when nothing is pending or the user chose to discard. */
  async function runLogout() {
    setBusy(true);
    try {
      await logOut();
      // BUG-008: hard navigation (replace, so Back cannot return to an app page). A full page load starts a fresh
      // Firestore SDK, so the next user on this tab never sees the previous user's data.
      window.location.replace("/login");
    } catch {
      toast.error(t("err.unknown"));
      setBusy(false);
      setConfirmOpen(false);
    }
  }

  // The unsaved-marks guard (data-unsaved-guard) has already run and replays this click only after Discard, so the
  // sync warning below never competes with it. Cancel in either dialog wipes nothing.
  async function onLogout() {
    const plan = planLogout(sync.online, sync.pending);
    if (plan === "confirm") {
      setConfirmOpen(true);
      return;
    }
    if (plan === "flush") {
      setBusy(true);
      const flushed = await flushPendingWrites();
      const stillPending = getSyncTracker().getState().pending.length;
      if (planAfterFlush(flushed, stillPending) === "confirm") {
        setBusy(false);
        setConfirmOpen(true);
        return;
      }
    }
    await runLogout();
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
      <ConfirmDialog
        open={confirmOpen}
        title={t("wipe.title")}
        body={t("wipe.body", { count: sync.pending })}
        confirmLabel={t("wipe.confirm")}
        destructive
        busy={busy}
        onConfirm={() => void runLogout()}
        onCancel={() => setConfirmOpen(false)}
      />
    </header>
  );
}
