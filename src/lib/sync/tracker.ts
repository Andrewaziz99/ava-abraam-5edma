// SyncTracker: the small store behind the sync status (ADR-002 §2, TASK-015). No React, no Firebase import.
// The data layer calls `track(meta, promise)` for every write it does NOT await; the tracker keeps the journal,
// the failed list, connectivity flags and a `dataVersion` counter. React reads it through `useSync()`.
import { errorCode } from "../errors";
import {
  JOURNAL_KEY,
  applyDelta,
  makeEntry,
  parseJournal,
  serializeJournal,
  toFailed,
  type ChangeMeta,
  type FailedEntry,
  type Journal,
  type JournalDelta,
  type JournalEntry,
} from "./journal";
import { isOnline } from "./status";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type SyncState = {
  pending: readonly JournalEntry[];
  failed: readonly FailedEntry[];
  browserOnline: boolean;
  /** SDK sentinel: true = listener got a server snapshot, false = stuck on the cache, null = unknown yet. */
  sdkConnected: boolean | null;
  /** True for `flashMs` after N went back to 0 ("All changes synced"). */
  flash: boolean;
  /** Increases on ack, rejection, discard, and on `onSnapshotsInSync` after a reconnect. */
  dataVersion: number;
  /** Epoch ms of the last 1+ -> 0 transition (memory only). */
  lastSyncedAt: number | null;
};

/** Also the server-side snapshot: no browser API was touched to build it. */
export const INITIAL_SYNC_STATE: SyncState = {
  pending: [],
  failed: [],
  browserOnline: true,
  sdkConnected: null,
  flash: false,
  dataVersion: 0,
  lastSyncedAt: null,
};

export const FLASH_MS = 3000;

export type TrackerOptions = {
  storage?: StorageLike | null;
  now?: () => number;
  genId?: () => string;
  flashMs?: number;
};

export function newChangeId(): string {
  const c = typeof crypto !== "undefined" ? crypto : undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

type RetryInfo = { meta: ChangeMeta; retry: () => Promise<unknown> };

export class SyncTracker {
  private state: SyncState = INITIAL_SYNC_STATE;
  private readonly listeners = new Set<() => void>();
  private readonly storage: StorageLike | null;
  private readonly now: () => number;
  private readonly genId: () => string;
  private readonly flashMs: number;

  private loaded = false;
  private generation = 0;
  private reconnected = false;
  private flashTimer: ReturnType<typeof setTimeout> | undefined;
  /** Ids tracked by this page and not settled yet. Pending entries not in here came from an earlier session. */
  private readonly live = new Set<string>();
  private readonly retries = new Map<string, RetryInfo>();

  constructor(options: TrackerOptions = {}) {
    this.storage = options.storage ?? null;
    this.now = options.now ?? Date.now;
    this.genId = options.genId ?? newChangeId;
    this.flashMs = options.flashMs ?? FLASH_MS;
  }

  // ---- store API (useSyncExternalStore) ----

  getState = (): SyncState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.ensureLoaded();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  // ---- writes ----

  /**
   * Registers a started, not awaited write. Never throws; handles the rejection itself.
   * `retry` (kept in memory only) lets the failed-changes sheet offer Retry.
   */
  track(meta: ChangeMeta, promise: Promise<unknown>, retry?: () => Promise<unknown>): void {
    this.ensureLoaded();
    const entry = makeEntry(meta, this.now(), this.genId);
    const generation = this.generation;
    this.live.add(entry.id);
    this.mutate({ addPending: [entry] });
    Promise.resolve(promise).then(
      () => this.settle(entry, generation, undefined, retry),
      (error: unknown) => this.settle(entry, generation, { error }, retry),
    );
  }

  private settle(
    entry: JournalEntry,
    generation: number,
    failure: { error: unknown } | undefined,
    retry?: () => Promise<unknown>,
  ): void {
    if (generation !== this.generation) return; // cleared meanwhile (logout / uid change)
    this.live.delete(entry.id);
    if (!failure) {
      this.mutate({ removePending: [entry.id] }, true);
      return;
    }
    if (retry) this.retries.set(entry.id, { meta: { id: entry.id, kind: entry.kind, label: entry.label }, retry });
    this.mutate(
      { removePending: [entry.id], addFailed: [toFailed(entry, errorCode(failure.error), this.now())] },
      true,
    );
  }

  canRetry(id: string): boolean {
    return this.retries.has(id) && this.state.failed.some((f) => f.id === id);
  }

  /** Runs the write again under the same id. Returns false when there is nothing to retry (e.g. after a reload). */
  retryFailed(id: string): boolean {
    const info = this.retries.get(id);
    if (!info || !this.state.failed.some((f) => f.id === id)) return false;
    this.retries.delete(id);
    this.mutate({ removeFailed: [id] });
    let promise: Promise<unknown>;
    try {
      promise = Promise.resolve(info.retry());
    } catch (error) {
      promise = Promise.reject(error);
    }
    this.track(info.meta, promise, info.retry);
    return true;
  }

  /** Drops a failed entry (the SDK already rolled the local view back) and tells pages to refetch. */
  discardFailed(id: string): void {
    this.retries.delete(id);
    this.mutate({ removeFailed: [id] }, true);
  }

  /**
   * Removes pending entries that this page did not start (they came from an earlier session) and were queued
   * before `olderThanOrEqual`. Called when `waitForPendingWrites()` resolves: after it, the SDK has nothing left.
   * Entries tracked by this page are removed by their own promise instead.
   */
  clearOrphans(olderThanOrEqual: number): void {
    this.ensureLoaded();
    const ids = this.state.pending
      .filter((e) => !this.live.has(e.id) && e.at <= olderThanOrEqual)
      .map((e) => e.id);
    if (ids.length > 0) this.mutate({ removePending: ids });
  }

  // ---- connectivity and refresh ----

  setBrowserOnline(value: boolean): void {
    if (this.state.browserOnline === value) return;
    const before = this.online();
    this.state = { ...this.state, browserOnline: value };
    this.markReconnect(before);
    this.emit();
  }

  setSdkConnected(value: boolean | null): void {
    if (this.state.sdkConnected === value) return;
    const before = this.online();
    this.state = { ...this.state, sdkConnected: value };
    this.markReconnect(before);
    this.emit();
  }

  /** True once after the connection came back; the provider uses it to bump `dataVersion` on `onSnapshotsInSync`. */
  consumeReconnect(): boolean {
    const was = this.reconnected;
    this.reconnected = false;
    return was;
  }

  bumpDataVersion(): void {
    this.state = { ...this.state, dataVersion: this.state.dataVersion + 1 };
    this.emit();
  }

  private online(): boolean {
    return isOnline(this.state.browserOnline, this.state.sdkConnected);
  }

  private markReconnect(wasOnline: boolean): void {
    if (!wasOnline && this.online()) this.reconnected = true;
  }

  // ---- storage ----

  /** Re-reads the journal (another tab changed it: `storage` event). */
  reload(): void {
    const stored = this.readStored();
    if (stored) this.setJournal(stored, false);
  }

  /** Clears journal, failed list and in-memory flags. Late settles of earlier promises are ignored. Keeps connectivity. */
  clear(): void {
    this.generation += 1;
    this.live.clear();
    this.retries.clear();
    this.reconnected = false;
    clearTimeout(this.flashTimer);
    this.flashTimer = undefined;
    try {
      this.storage?.removeItem(JOURNAL_KEY);
    } catch {
      // storage unavailable: nothing to remove
    }
    this.loaded = true;
    this.state = {
      ...this.state,
      pending: [],
      failed: [],
      flash: false,
      lastSyncedAt: null,
      dataVersion: this.state.dataVersion + 1,
    };
    this.emit();
  }

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    const stored = this.readStored();
    if (stored) this.setJournal(stored, false);
  }

  private readStored(): Journal | null {
    if (!this.storage) return null;
    try {
      return parseJournal(this.storage.getItem(JOURNAL_KEY));
    } catch {
      return null;
    }
  }

  private writeStored(journal: Journal): void {
    if (!this.storage) return;
    try {
      if (journal.pending.length === 0 && journal.failed.length === 0) this.storage.removeItem(JOURNAL_KEY);
      else this.storage.setItem(JOURNAL_KEY, serializeJournal(journal));
    } catch {
      // private mode or quota: the in-memory state still works for this session
    }
  }

  /** Applies a delta on top of what is stored (so other tabs' entries survive), saves it, publishes it. */
  private mutate(delta: JournalDelta, bump = false): void {
    const base: Journal = this.readStored() ?? { pending: [...this.state.pending], failed: [...this.state.failed] };
    const next = applyDelta(base, delta);
    this.writeStored(next);
    this.setJournal(next, bump);
  }

  private setJournal(journal: Journal, bump: boolean): void {
    const hadPending = this.state.pending.length > 0;
    const hasPending = journal.pending.length > 0;
    let { flash, lastSyncedAt } = this.state;

    if (hasPending) {
      flash = false;
      clearTimeout(this.flashTimer);
      this.flashTimer = undefined;
    } else if (hadPending) {
      flash = true;
      lastSyncedAt = this.now();
      clearTimeout(this.flashTimer);
      this.flashTimer = setTimeout(() => {
        this.flashTimer = undefined;
        this.state = { ...this.state, flash: false };
        this.emit();
      }, this.flashMs);
    }

    this.state = {
      ...this.state,
      pending: journal.pending,
      failed: journal.failed,
      flash,
      lastSyncedAt,
      dataVersion: bump ? this.state.dataVersion + 1 : this.state.dataVersion,
    };
    this.emit();
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

// ---- singleton for the app ----

let singleton: SyncTracker | null = null;

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The one tracker of the page. Created on first use, never at import time (SSR-safe). */
export function getSyncTracker(): SyncTracker {
  if (!singleton) singleton = new SyncTracker({ storage: browserStorage() });
  return singleton;
}

export function track(meta: ChangeMeta, promise: Promise<unknown>, retry?: () => Promise<unknown>): void {
  getSyncTracker().track(meta, promise, retry);
}

/** Journal, failed list and flags are removed (logout, uid change). Call it BEFORE terminate(db). */
export function clearSyncState(): void {
  getSyncTracker().clear();
}
