"use client";

import { useEffect } from "react";
import { adoptUid, isOtherUser } from "@/lib/auth";
import { useAuth } from "@/lib/auth-context";
import { warmUp } from "@/lib/data/warm-up";
import { setOfflineProbe } from "@/lib/data/read";
import { isOnline } from "@/lib/sync/status";
import { getSyncTracker } from "@/lib/sync/tracker";
import { useSync } from "@/lib/sync";

/**
 * Renders nothing. Once a user is signed in (AuthProvider only reports that after the storage-ready gate) it
 * remembers whose data is in the cache (`5edma.lastUid`, adopted without a wipe for v0.1 users) and fills the
 * offline cache with `warmUp(uid)` (ADR-002 §1). Re-runs when the connection returns; the 12 h gate per class
 * stops repeat reads.
 */
export function WarmUp() {
  const auth = useAuth();
  const { online } = useSync();
  const uid = auth.status === "signed-in" ? auth.user.uid : null;

  // Reads use the cache when the SDK knows it is offline even if navigator.onLine is true.
  useEffect(() => {
    setOfflineProbe(() => {
      const s = getSyncTracker().getState();
      return !isOnline(s.browserOnline, s.sdkConnected);
    });
    return () => setOfflineProbe(null);
  }, []);

  useEffect(() => {
    if (!uid || !online) return;
    // A different user is being signed in: the sign-in path wipes and reloads; do not cache anything for them yet.
    if (isOtherUser(uid)) return;
    adoptUid(uid);
    void warmUp(uid);
  }, [uid, online]);

  return null;
}
