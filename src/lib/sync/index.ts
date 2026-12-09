// Single import point of the sync core (TASK-015). The data layer uses `track`; UI uses `useSync`.
// Note: `useSync` and `SyncProvider` are client-only modules; data-layer files import only `track` / `newChangeId`.
export { track, newChangeId, clearSyncState, getSyncTracker, SyncTracker } from "./tracker";
export type { SyncState, StorageLike, TrackerOptions } from "./tracker";
export type { ChangeMeta, JournalEntry, FailedEntry, Journal } from "./journal";
export { JOURNAL_KEY } from "./journal";
export { deriveStatus, isOnline, failureReasonKey } from "./status";
export type { SyncStatus, FailureReasonKey } from "./status";
export { useSync } from "./use-sync";
export type { SyncApi } from "./use-sync";
export { SyncProvider } from "./provider";
