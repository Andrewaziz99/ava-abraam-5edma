"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { cn, focusRing } from "@/lib/cn";
import { isIos, isStandalone } from "@/lib/install";
import { useSync } from "@/lib/sync/use-sync";
import { showIosHint, stripModel, type StripIcon, type StripTone } from "@/lib/sync-view";
import { SyncDetailsDialog } from "./SyncDetailsDialog";

const STANDALONE_QUERY = "(display-mode: standalone)";

function subscribeEnv(onChange: () => void): () => void {
  const mql = window.matchMedia(STANDALONE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

// Boolean snapshot: stable between calls, false on the server (no hydration mismatch).
function getIosHint(): boolean {
  const standalone = isStandalone({
    displayModeStandalone: window.matchMedia(STANDALONE_QUERY).matches,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
  const ios = isIos({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
  });
  return showIosHint(ios, standalone);
}

const toneClass: Record<StripTone, string> = {
  quiet: "bg-background text-muted-foreground",
  neutral: "bg-card text-foreground",
  success: "bg-card text-success",
  danger: "bg-danger-soft text-danger",
};

function Icon({ name }: { name: StripIcon }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "online" && <circle cx="12" cy="12" r="4" fill="currentColor" />}
      {name === "offline" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m5.6 5.6 12.8 12.8" />
        </>
      )}
      {name === "pending" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}
      {name === "synced" && <path d="m5 12.5 4.5 4.5L19 7.5" />}
      {name === "error" && (
        <>
          <path d="M12 3 2.5 20h19L12 3Z" />
          <path d="M12 10v4M12 17.5v.01" />
        </>
      )}
    </svg>
  );
}

/**
 * Slim status strip under the sticky header (TASK-018, REQ-039). Quiet states (online, "all synced") are a
 * 28 px line of text; states that need attention (offline, N waiting, sync problem) become one full-width
 * button (44 px target) that opens the details sheet. It sits at the top, so it never meets the install button
 * (bottom end) or the attendance Save bar (bottom).
 *
 * Screen readers: two always-mounted visually hidden regions carry the announcements, `role="status"` for
 * normal changes and `role="alert"` for sync problems; the visible strip is not itself live (no double reading).
 */
export function SyncStatusStrip() {
  const t = useTranslations();
  const sync = useSync();
  const iosHint = useSyncExternalStore(subscribeEnv, getIosHint, () => false);
  const [open, setOpen] = useState(false);

  const model = stripModel(sync.status, sync.pending, sync.failed.length);
  // One explicit call per key: the message keys are typed, and only some take {count}.
  const count = model.values.count;
  let text: string;
  switch (model.labelKey) {
    case "sync.strip.error":
      text = t("sync.strip.error", { count });
      break;
    case "sync.strip.pending":
      text = t("sync.strip.pending", { count });
      break;
    case "sync.strip.offlinePending":
      text = t("sync.strip.offlinePending", { count });
      break;
    case "sync.strip.offline":
      text = t("sync.strip.offline");
      break;
    case "sync.strip.synced":
      text = t("sync.strip.synced");
      break;
    default:
      text = t("sync.strip.online");
  }
  const interactive = model.actionable || iosHint;

  const content = (
    <>
      <Icon name={model.icon} />
      <span className="min-w-0 flex-1 text-start" dir="auto">
        {text}
      </span>
      {interactive && (
        <span className="shrink-0 font-semibold underline underline-offset-2">{t("sync.strip.details")}</span>
      )}
    </>
  );

  const base = cn("flex w-full items-center gap-2 px-4 text-sm", toneClass[model.tone]);

  return (
    <div className="sticky top-14 z-10 border-b border-border print:hidden">
      {interactive ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={cn(base, "min-h-11 cursor-pointer py-1 hover:bg-border/40", focusRing)}
        >
          {content}
        </button>
      ) : (
        <div className={cn(base, "min-h-7 py-1")}>{content}</div>
      )}

      <div role="status" aria-live="polite" className="sr-only">
        {model.live === "status" ? text : ""}
      </div>
      <div role="alert" className="sr-only">
        {model.live === "alert" ? text : ""}
      </div>

      <SyncDetailsDialog open={open} onClose={() => setOpen(false)} iosHint={iosHint} />
    </div>
  );
}

