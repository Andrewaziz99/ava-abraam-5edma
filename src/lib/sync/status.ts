// Pure status derivation for the sync UI (REQ-039). No browser API, no React.

export type SyncStatus = "online" | "offline" | "pending" | "synced" | "error";

export type StatusInput = {
  /** Browser and SDK both say we are connected (see `isOnline`). */
  online: boolean;
  /** Unacknowledged changes (N). */
  pending: number;
  /** Changes the server refused. */
  failed: number;
  /** True for a few seconds after N went back to 0. */
  flash: boolean;
};

/** Priority: error > offline > pending > synced > online. */
export function deriveStatus({ online, pending, failed, flash }: StatusInput): SyncStatus {
  if (failed > 0) return "error";
  if (!online) return "offline";
  if (pending > 0) return "pending";
  if (flash) return "synced";
  return "online";
}

/**
 * Connectivity from two signals: `navigator.onLine` and the SDK sentinel (`null` = not known yet, treated as
 * connected so the app does not flash "offline" on launch). Either signal saying "offline" wins.
 */
export function isOnline(browserOnline: boolean, sdkConnected: boolean | null): boolean {
  return browserOnline && sdkConnected !== false;
}

export type FailureReasonKey =
  | "sync.reason.denied"
  | "sync.reason.missing"
  | "sync.reason.network"
  | "sync.reason.unknown";

/** Message key (root namespace, same style as `errors.ts`) for a Firestore error code of a rejected write. */
export function failureReasonKey(code: string): FailureReasonKey {
  switch (code) {
    case "permission-denied":
    case "unauthenticated":
      return "sync.reason.denied";
    case "not-found":
      return "sync.reason.missing";
    case "unavailable":
    case "deadline-exceeded":
    case "cancelled":
    case "aborted":
      return "sync.reason.network";
    default:
      return "sync.reason.unknown";
  }
}
