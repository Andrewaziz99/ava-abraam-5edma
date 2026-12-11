// Pure parts of the logout / uid-change wipe (ADR-002 §6, TASK-021). No Firebase, React or tracker imports, so it is
// unit-testable in node. The Firebase-dependent steps (terminate, clearIndexedDbPersistence, signOut) live in
// `auth.ts` and `firebase.ts` and call these helpers.
import { WARMED_AT_KEY } from "./read-helpers";
import { JOURNAL_KEY } from "./sync/journal";

/** localStorage key: uid whose data is in this device's Firestore cache. Missing for v0.1 users (memory-only cache). */
export const LAST_UID_KEY = "5edma.lastUid";

/** Logout waits at most this long for pending writes to reach the server (ADR-002 §6). */
export const FLUSH_TIMEOUT_MS = 5000;

/** Firestore names its IndexedDB databases `firestore/<app>/<project>/<db>` (and `firestore/.../main`). */
export const FIRESTORE_DB_PREFIX = "firestore/";

/** How long we wait for one `deleteDatabase` before giving up (another tab may hold the connection open). */
export const DELETE_DB_TIMEOUT_MS = 3000;

/** Keys removed by every wipe. `5edma.wipe` is NOT in the list: the caller owns that flag. */
export const WIPE_LOCAL_KEYS: readonly string[] = [JOURNAL_KEY, WARMED_AT_KEY, LAST_UID_KEY];

export type LogoutPlan =
  /** Nothing pending: wipe right away. */
  | "wipe"
  /** Online with pending changes: try to send them first (max 5 s). */
  | "flush"
  /** Offline with pending changes: ask the user before discarding them. */
  | "confirm";

/** First decision of Log out, from connectivity and the number of unacknowledged changes. */
export function planLogout(online: boolean, pending: number): LogoutPlan {
  if (pending <= 0) return "wipe";
  return online ? "flush" : "confirm";
}

/** Second decision, after the flush attempt: `flushed` = `waitForPendingWrites` resolved within the timeout. */
export function planAfterFlush(flushed: boolean, pending: number): "wipe" | "confirm" {
  return flushed || pending <= 0 ? "wipe" : "confirm";
}

export type UidChangeAction =
  /** First v0.2 launch of a v0.1 user (no `lastUid`): remember the uid, wipe nothing. */
  | "adopt"
  /** Same user as before. */
  | "none"
  /** A different user: the cache and journal of the previous one must go. */
  | "wipe";

export function uidChangeAction(lastUid: string | null | undefined, uid: string): UidChangeAction {
  if (!lastUid) return "adopt";
  return lastUid === uid ? "none" : "wipe";
}

/** Resolves true if `promise` settled fulfilled within `ms`; false on timeout or rejection. Never rejects. */
export function settledWithin(promise: Promise<unknown>, ms: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), ms);
    promise.then(
      () => {
        clearTimeout(timer);
        resolve(true);
      },
      () => {
        clearTimeout(timer);
        resolve(false);
      },
    );
  });
}

type KeyStore = Pick<Storage, "removeItem">;

/** Removes the journal, warm-up map and last-uid keys. Never throws. */
export function clearSessionKeys(storage: KeyStore | null | undefined): void {
  if (!storage) return;
  for (const key of WIPE_LOCAL_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      // storage blocked: nothing to remove
    }
  }
}

/** Only Firestore's own databases are deleted (never the Auth session database). */
export function firestoreDatabaseNames(names: readonly (string | null | undefined)[]): string[] {
  return names.filter((n): n is string => typeof n === "string" && n.startsWith(FIRESTORE_DB_PREFIX));
}

function deleteOne(factory: IDBFactory, name: string, timeoutMs: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    try {
      const request = factory.deleteDatabase(name);
      request.onsuccess = () => finish(true);
      request.onerror = () => finish(false);
      // `blocked` only means another connection is still open; the delete may still complete, so keep waiting.
    } catch {
      finish(false);
    }
  });
}

/**
 * Deletes every Firestore IndexedDB database (plus `fallbackNames` when the browser cannot list databases).
 * Resolves true when none failed. Never rejects.
 */
export async function deleteFirestoreDatabases(
  factory: IDBFactory | null | undefined,
  fallbackNames: readonly string[] = [],
  timeoutMs: number = DELETE_DB_TIMEOUT_MS,
): Promise<boolean> {
  if (!factory) return true;
  let names: string[] = [...fallbackNames];
  try {
    if (typeof factory.databases === "function") {
      const listed = await factory.databases();
      names = [...names, ...firestoreDatabaseNames(listed.map((d) => d.name))];
    }
  } catch {
    // keep the fallback names
  }
  const unique = [...new Set(names)];
  const results = await Promise.all(unique.map((name) => deleteOne(factory, name, timeoutMs)));
  return results.every(Boolean);
}
