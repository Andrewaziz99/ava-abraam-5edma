"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { cn, focusRing } from "@/lib/cn";
import { INSTALL_DISMISS_KEY, dismissUntil, isDismissed, isIos, isStandalone } from "@/lib/install";
import { Button } from "./Button";

// Chromium-only event, not in lib.dom.
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type Env = "standalone" | "ios" | "other";

const STANDALONE_QUERY = "(display-mode: standalone)";

// ---- environment (standalone / iOS), read through useSyncExternalStore: "other" on the server, no hydration mismatch.
function subscribeEnv(onChange: () => void): () => void {
  const mql = window.matchMedia(STANDALONE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function getEnv(): Env {
  const standalone = isStandalone({
    displayModeStandalone: window.matchMedia(STANDALONE_QUERY).matches,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
  if (standalone) return "standalone";
  return isIos({ userAgent: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints })
    ? "ios"
    : "other";
}

// ---- dismissal (localStorage, with an in-memory fallback for private mode)
const dismissListeners = new Set<() => void>();
let memoryDismissedUntil: string | null = null;

function subscribeDismissed(onChange: () => void): () => void {
  dismissListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    dismissListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getDismissed(): boolean {
  let stored: string | null = memoryDismissedUntil;
  try {
    stored = window.localStorage.getItem(INSTALL_DISMISS_KEY) ?? stored;
  } catch {
    // Storage blocked (private mode): use the in-memory value.
  }
  return isDismissed(Date.now(), stored);
}

function storeDismissal(): void {
  const until = String(dismissUntil(Date.now()));
  memoryDismissedUntil = until;
  try {
    window.localStorage.setItem(INSTALL_DISMISS_KEY, until);
  } catch {
    // Non-fatal: hidden for this page session only.
  }
  dismissListeners.forEach((fn) => fn());
}

/**
 * Floating "Install app" button (CR-006, REQ-045/046). Rendered once in the root layout.
 * Position: fixed at the logical end (end-4), bottom offset 6rem + safe area so it always clears the
 * 68 px sticky Save bar on the attendance page. z-40: below dialogs (top layer) and toasts (z-50).
 */
export function InstallButton() {
  const t = useTranslations("install");
  const tc = useTranslations("common");
  const env = useSyncExternalStore(subscribeEnv, getEnv, (): Env => "other");
  const dismissed = useSyncExternalStore(subscribeDismissed, getDismissed, () => true);
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosOpen, setIosOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault(); // keep the event for our own button
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setPromptEvent(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (iosOpen && !dialog.open) dialog.showModal();
    else if (!iosOpen && dialog.open) dialog.close();
  }, [iosOpen]);

  const canShow = env !== "standalone" && !dismissed && (promptEvent !== null || env === "ios");
  if (!canShow && !iosOpen) return null;

  async function onInstall() {
    if (promptEvent) {
      const event = promptEvent;
      setPromptEvent(null); // the event can be used only once
      try {
        await event.prompt();
        await event.userChoice;
      } catch {
        // Prompt refused or already used: nothing to do, the button stays hidden until the browser fires a new event.
      }
      return;
    }
    if (env === "ios") {
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setIosOpen(true);
    }
  }

  return (
    <>
      {canShow && (
        <div className="fixed end-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-40 flex items-center rounded-full bg-primary text-primary-foreground shadow-lg print:hidden">
          <button
            type="button"
            onClick={onInstall}
            className={cn(
              "inline-flex h-12 min-w-11 cursor-pointer items-center gap-2 rounded-s-full ps-4 pe-2 text-base font-semibold hover:bg-primary-hover",
              focusRing,
            )}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
            </svg>
            {t("button")}
          </button>
          <button
            type="button"
            onClick={storeDismissal}
            aria-label={t("dismiss")}
            className={cn(
              "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-e-full hover:bg-primary-hover",
              focusRing,
            )}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      <dialog
        ref={dialogRef}
        aria-labelledby="install-ios-title"
        aria-describedby="install-ios-body"
        onClose={() => {
          setIosOpen(false);
          // Native <dialog> restores focus on most browsers; do it explicitly for the ones that do not (iOS Safari).
          triggerRef.current?.focus();
          triggerRef.current = null;
        }}
        // BUG-011 / REQ-046: a tap on the backdrop is a click whose target is the <dialog> itself. The padding lives
        // on the inner wrapper, so a tap inside the content never has the dialog as its target.
        onClick={(e) => {
          if (e.target === e.currentTarget) setIosOpen(false);
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl bg-card p-0 text-foreground shadow-lg backdrop:bg-black/40 print:hidden"
      >
        <div className="p-6">
          <h2 id="install-ios-title" className="text-lg font-bold">
            {t("button")}
          </h2>
          <p id="install-ios-body" className="mt-2 text-base text-muted-foreground">
            {t("iosSteps")}
          </p>
          <div className="mt-6 flex justify-end">
            <Button onClick={() => setIosOpen(false)}>{tc("close")}</Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
