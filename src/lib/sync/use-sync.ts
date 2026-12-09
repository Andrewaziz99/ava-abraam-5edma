"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { FailedEntry, JournalEntry } from "./journal";
import { deriveStatus, isOnline, type SyncStatus } from "./status";
import { INITIAL_SYNC_STATE, getSyncTracker, type SyncState } from "./tracker";

export type SyncApi = {
  status: SyncStatus;
  /** Browser online AND the SDK sentinel not stuck on the cache. */
  online: boolean;
  /** N unacknowledged logical changes. */
  pending: number;
  pendingChanges: readonly JournalEntry[];
  failed: readonly FailedEntry[];
  /** Effect dependency for refetching after an ack, a rollback, a discard or a reconnect. */
  dataVersion: number;
  lastSyncedAt: number | null;
  canRetry(id: string): boolean;
  retry(id: string): boolean;
  discard(id: string): void;
  /** Asks the SDK to confirm that everything was sent (no-op until the provider is mounted). */
  syncNow(): void;
};

// The provider registers its flusher here, so `syncNow` works from any component.
let flushHandler: (() => void) | null = null;

export function registerFlushHandler(handler: (() => void) | null): void {
  flushHandler = handler;
}

const subscribe = (listener: () => void): (() => void) => getSyncTracker().subscribe(listener);
const getSnapshot = (): SyncState => getSyncTracker().getState();
const getServerSnapshot = (): SyncState => INITIAL_SYNC_STATE;

function canRetry(id: string): boolean {
  return getSyncTracker().canRetry(id);
}
function retry(id: string): boolean {
  return getSyncTracker().retryFailed(id);
}
function discard(id: string): void {
  getSyncTracker().discardFailed(id);
}
function syncNow(): void {
  flushHandler?.();
}

/** Sync state for the UI and for page effects (`dataVersion`). Works with or without `SyncProvider`. */
export function useSync(): SyncApi {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo<SyncApi>(() => {
    const online = isOnline(state.browserOnline, state.sdkConnected);
    return {
      status: deriveStatus({
        online,
        pending: state.pending.length,
        failed: state.failed.length,
        flash: state.flash,
      }),
      online,
      pending: state.pending.length,
      pendingChanges: state.pending,
      failed: state.failed,
      dataVersion: state.dataVersion,
      lastSyncedAt: state.lastSyncedAt,
      canRetry,
      retry,
      discard,
      syncNow,
    };
  }, [state]);
}
