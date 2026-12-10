// View-model helpers for the sync status strip and details sheet (TASK-018, REQ-039/042). Pure: no React, no
// browser API, no Date.now(). Components pass everything in.

import { formatDate, todayCairo } from "./dates";
import type { FailedEntry, JournalEntry } from "./sync/journal";
import type { SyncStatus } from "./sync/status";

export type StripIcon = "online" | "offline" | "pending" | "synced" | "error";
export type StripTone = "quiet" | "neutral" | "success" | "danger";

/** Root-namespace message keys under `sync.strip.*`. `pending`, `offlinePending` and `error` take `{count}`. */
export type StripLabelKey =
  | "sync.strip.online"
  | "sync.strip.offline"
  | "sync.strip.offlinePending"
  | "sync.strip.pending"
  | "sync.strip.synced"
  | "sync.strip.error";

export type StripModel = {
  icon: StripIcon;
  labelKey: StripLabelKey;
  /** Values for the message (`count`). */
  values: { count: number };
  tone: StripTone;
  /** Opens the details sheet (a button with a 44 px target). Quiet states are plain text. */
  actionable: boolean;
  /** Screen-reader channel: errors use `role="alert"`, everything else `role="status"`. */
  live: "status" | "alert";
};

/** What the strip shows for a sync state. `pending` and `failed` are the list lengths. */
export function stripModel(status: SyncStatus, pending: number, failed: number): StripModel {
  switch (status) {
    case "error":
      return {
        icon: "error",
        labelKey: "sync.strip.error",
        values: { count: failed },
        tone: "danger",
        actionable: true,
        live: "alert",
      };
    case "offline":
      return {
        icon: "offline",
        labelKey: pending > 0 ? "sync.strip.offlinePending" : "sync.strip.offline",
        values: { count: pending },
        tone: "neutral",
        actionable: true,
        live: "status",
      };
    case "pending":
      return {
        icon: "pending",
        labelKey: "sync.strip.pending",
        values: { count: pending },
        tone: "neutral",
        actionable: true,
        live: "status",
      };
    case "synced":
      return {
        icon: "synced",
        labelKey: "sync.strip.synced",
        values: { count: 0 },
        tone: "success",
        actionable: false,
        live: "status",
      };
    default:
      return {
        icon: "online",
        labelKey: "sync.strip.online",
        values: { count: 0 },
        tone: "quiet",
        actionable: false,
        live: "status",
      };
  }
}

/**
 * The iPhone Safari hint (ADR-002 D6) applies only to iOS that is NOT running as an installed app.
 * Inputs come from `isIos` / `isStandalone` in `lib/install.ts`.
 */
export function showIosHint(ios: boolean, standalone: boolean): boolean {
  return ios && !standalone;
}

const timeOfDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** `DD/MM/YYYY HH:mm` in Cairo time with Western digits (REQ-031). Empty string for a bad timestamp. */
export function formatChangeTime(at: number): string {
  if (typeof at !== "number" || !Number.isFinite(at) || at < 0) return "";
  const date = new Date(at);
  return `${formatDate(todayCairo(date))} ${timeOfDay.format(date)}`;
}

/** How many rows of each list the sheet draws; the rest are summarised ("and N more"). */
export const MAX_ROWS = 20;

export type Row<T> = { entry: T; time: string };

export type ChangeGroups = {
  /** Oldest first: the order they will be sent. */
  pending: Row<JournalEntry>[];
  pendingHidden: number;
  /** Newest failure first. */
  failed: Row<FailedEntry>[];
  failedHidden: number;
};

/** Sorts, caps and time-formats the two lists for the details sheet. Does not mutate its inputs. */
export function groupChanges(
  pending: readonly JournalEntry[],
  failed: readonly FailedEntry[],
  maxRows: number = MAX_ROWS,
): ChangeGroups {
  const pendingSorted = [...pending].sort((a, b) => a.at - b.at);
  const failedSorted = [...failed].sort((a, b) => b.failedAt - a.failedAt);
  return {
    pending: pendingSorted.slice(0, maxRows).map((entry) => ({ entry, time: formatChangeTime(entry.at) })),
    pendingHidden: Math.max(0, pendingSorted.length - maxRows),
    failed: failedSorted.slice(0, maxRows).map((entry) => ({ entry, time: formatChangeTime(entry.failedAt) })),
    failedHidden: Math.max(0, failedSorted.length - maxRows),
  };
}

/** Row label: the stored label, or null when it is blank (the component shows a localized fallback). */
export function entryLabel(entry: { label: string }): string | null {
  const label = entry.label.trim();
  return label === "" ? null : label;
}
