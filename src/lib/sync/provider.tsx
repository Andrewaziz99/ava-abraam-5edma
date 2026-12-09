"use client";

import { useEffect } from "react";
import { collection, onSnapshot, onSnapshotsInSync, query, waitForPendingWrites, where } from "firebase/firestore";
import { useAuth } from "../auth-context";
import { getFirebase, requestPersistentStorage } from "../firebase";
import { createFlusher } from "./flusher";
import { JOURNAL_KEY } from "./journal";
import { getSyncTracker } from "./tracker";
import { registerFlushHandler } from "./use-sync";

/** How long the sentinel must stay on the cache before we call it "offline" (avoids a flash while the app starts). */
export const SENTINEL_GRACE_MS = 3000;

/**
 * Runs the side effects of the sync core (ADR-002 §2): connectivity (browser events plus a sentinel `classes`
 * listener), `waitForPendingWrites()` after each tracked write, on reconnect, on focus and on visibility change,
 * `onSnapshotsInSync` to refresh pages, and `navigator.storage.persist()`. Renders nothing itself.
 * Mount once, inside the auth guard (it needs the signed-in user).
 */
export function SyncProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const uid = auth.status === "signed-in" ? auth.user.uid : null;

  useEffect(() => {
    if (!uid) return;
    const fb = getFirebase();
    if (!fb) return;
    const { db } = fb;
    const tracker = getSyncTracker();

    requestPersistentStorage();
    tracker.setBrowserOnline(navigator.onLine);

    const flush = createFlusher(
      () => waitForPendingWrites(db),
      (startedAt) => tracker.clearOrphans(startedAt),
    );
    registerFlushHandler(flush);

    const onOnline = () => {
      tracker.setBrowserOnline(true);
      flush();
    };
    const onOffline = () => tracker.setBrowserOnline(false);
    const onFocus = () => flush();
    const onVisibility = () => {
      if (document.visibilityState === "visible") flush();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === JOURNAL_KEY || event.key === null) tracker.reload();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);

    // After each newly tracked write, ask the SDK to confirm it (also covers entries left by an earlier session).
    let lastCount = tracker.getState().pending.length;
    const unsubTracker = tracker.subscribe(() => {
      const count = tracker.getState().pending.length;
      if (count > lastCount) flush();
      lastCount = count;
    });

    // Sentinel: `fromCache` stays true while the SDK has no server connection (offline, or lie-fi).
    let graceTimer: ReturnType<typeof setTimeout> | undefined;
    let unsubSentinel: (() => void) | undefined;
    let unsubInSync: (() => void) | undefined;
    try {
      unsubSentinel = onSnapshot(
        query(collection(db, "classes"), where("ownerUid", "==", uid)),
        { includeMetadataChanges: true },
        (snap) => {
          if (!snap.metadata.fromCache) {
            clearTimeout(graceTimer);
            graceTimer = undefined;
            tracker.setSdkConnected(true);
          } else if (graceTimer === undefined) {
            graceTimer = setTimeout(() => {
              graceTimer = undefined;
              tracker.setSdkConnected(false);
            }, SENTINEL_GRACE_MS);
          }
        },
        () => {
          // Permission or network error on the sentinel: leave the state as the browser flags say.
        },
      );
      unsubInSync = onSnapshotsInSync(db, () => {
        if (tracker.consumeReconnect()) tracker.bumpDataVersion();
      });
    } catch {
      // The sentinel is an improvement; the browser flags alone still drive the status.
    }

    flush();

    return () => {
      registerFlushHandler(null);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
      unsubTracker();
      clearTimeout(graceTimer);
      unsubSentinel?.();
      unsubInSync?.();
    };
  }, [uid]);

  return <>{children}</>;
}
