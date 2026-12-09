import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JOURNAL_KEY, parseJournal } from "@/lib/sync/journal";
import { FLASH_MS, SyncTracker, type StorageLike } from "@/lib/sync/tracker";

const tick = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

function deferred<T = void>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function memoryStorage(initial?: string) {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(JOURNAL_KEY, initial);
  const storage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
  return { storage, map };
}

function makeTracker(storage: StorageLike | null, start = 1000) {
  let clock = start;
  let n = 0;
  const tracker = new SyncTracker({ storage, now: () => clock, genId: () => `id${++n}` });
  return { tracker, advance: (ms: number) => (clock += ms) };
}

const meta = (id: string, label = id) => ({ id, kind: "member.add", label });

describe("SyncTracker counter", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("goes 0 -> 2 -> 0 as writes are acknowledged", async () => {
    const { storage, map } = memoryStorage();
    const { tracker } = makeTracker(storage);
    const a = deferred();
    const b = deferred();

    expect(tracker.getState().pending).toHaveLength(0);
    tracker.track(meta("a"), a.promise);
    tracker.track(meta("b"), b.promise);
    expect(tracker.getState().pending.map((e) => e.id)).toEqual(["a", "b"]);
    expect(parseJournal(map.get(JOURNAL_KEY)).pending).toHaveLength(2);

    a.resolve();
    await tick();
    expect(tracker.getState().pending.map((e) => e.id)).toEqual(["b"]);

    b.resolve();
    await tick();
    expect(tracker.getState().pending).toHaveLength(0);
    expect(map.has(JOURNAL_KEY)).toBe(false);
  });

  it("generates an id when none is given and notifies subscribers", async () => {
    const { tracker } = makeTracker(null);
    const listener = vi.fn();
    tracker.subscribe(listener);
    const d = deferred();
    tracker.track({ kind: "x", label: "y" }, d.promise);
    expect(tracker.getState().pending[0].id).toBe("id1");
    expect(listener).toHaveBeenCalled();
  });

  it("bumps dataVersion on every ack", async () => {
    const { tracker } = makeTracker(null);
    const d = deferred();
    tracker.track(meta("a"), d.promise);
    const before = tracker.getState().dataVersion;
    d.resolve();
    await tick();
    expect(tracker.getState().dataVersion).toBe(before + 1);
  });

  it("flashes 'synced' for a few seconds after N returns to 0", async () => {
    const { tracker } = makeTracker(null, 5000);
    const d = deferred();
    tracker.track(meta("a"), d.promise);
    expect(tracker.getState().flash).toBe(false);
    d.resolve();
    await tick();
    expect(tracker.getState().flash).toBe(true);
    expect(tracker.getState().lastSyncedAt).toBe(5000);
    vi.advanceTimersByTime(FLASH_MS - 1);
    expect(tracker.getState().flash).toBe(true);
    vi.advanceTimersByTime(1);
    expect(tracker.getState().flash).toBe(false);
  });

  it("cancels the flash when a new change arrives", async () => {
    const { tracker } = makeTracker(null);
    const a = deferred();
    tracker.track(meta("a"), a.promise);
    a.resolve();
    await tick();
    expect(tracker.getState().flash).toBe(true);
    tracker.track(meta("b"), deferred().promise);
    expect(tracker.getState().flash).toBe(false);
  });
});

describe("SyncTracker failures", () => {
  it("moves a rejected write to the failed list with its code and bumps dataVersion", async () => {
    const { storage, map } = memoryStorage();
    const { tracker } = makeTracker(storage);
    const d = deferred();
    tracker.track(meta("a", "Mina"), d.promise);
    const before = tracker.getState().dataVersion;

    d.reject(Object.assign(new Error("nope"), { code: "permission-denied" }));
    await tick();

    const s = tracker.getState();
    expect(s.pending).toHaveLength(0);
    expect(s.failed).toHaveLength(1);
    expect(s.failed[0]).toMatchObject({ id: "a", label: "Mina", code: "permission-denied" });
    expect(s.dataVersion).toBe(before + 1);
    expect(parseJournal(map.get(JOURNAL_KEY)).failed).toHaveLength(1);
  });

  it("records an empty code for a rejection without one, and for a null rejection", async () => {
    const { tracker } = makeTracker(null);
    tracker.track(meta("a"), Promise.reject(null));
    tracker.track(meta("b"), Promise.reject(new Error("plain")));
    await tick();
    expect(tracker.getState().failed.map((f) => [f.id, f.code])).toEqual([
      ["a", ""],
      ["b", ""],
    ]);
  });

  it("discard removes the failed entry and bumps dataVersion", async () => {
    const { tracker } = makeTracker(null);
    tracker.track(meta("a"), Promise.reject(new Error("x")));
    await tick();
    const before = tracker.getState().dataVersion;
    tracker.discardFailed("a");
    expect(tracker.getState().failed).toHaveLength(0);
    expect(tracker.getState().dataVersion).toBe(before + 1);
  });

  it("retry runs the write again under the same id and clears the failure on success", async () => {
    const { tracker } = makeTracker(null);
    const again = deferred();
    const retry = vi.fn(() => again.promise);
    tracker.track(meta("a", "Mina"), Promise.reject(new Error("x")), retry);
    await tick();
    expect(tracker.canRetry("a")).toBe(true);

    expect(tracker.retryFailed("a")).toBe(true);
    expect(retry).toHaveBeenCalledTimes(1);
    expect(tracker.getState().failed).toHaveLength(0);
    expect(tracker.getState().pending.map((e) => [e.id, e.label])).toEqual([["a", "Mina"]]);

    again.resolve();
    await tick();
    expect(tracker.getState().pending).toHaveLength(0);
    expect(tracker.getState().failed).toHaveLength(0);
  });

  it("a failed retry returns to the failed list, also when the retry function throws", async () => {
    const { tracker } = makeTracker(null);
    const retry = vi.fn(() => {
      throw Object.assign(new Error("still"), { code: "not-found" });
    });
    tracker.track(meta("a"), Promise.reject(new Error("x")), retry);
    await tick();
    tracker.retryFailed("a");
    await tick();
    expect(tracker.getState().failed[0]).toMatchObject({ id: "a", code: "not-found" });
  });

  it("cannot retry without a retry function, or for an unknown id", async () => {
    const { tracker } = makeTracker(null);
    tracker.track(meta("a"), Promise.reject(new Error("x")));
    await tick();
    expect(tracker.canRetry("a")).toBe(false);
    expect(tracker.retryFailed("a")).toBe(false);
    expect(tracker.retryFailed("nope")).toBe(false);
  });
});

describe("SyncTracker persistence", () => {
  it("restores the journal after a reload and clears orphans, but not live entries", async () => {
    const { storage } = memoryStorage();
    const first = makeTracker(storage, 1000);
    first.tracker.track(meta("old1"), deferred().promise);
    first.tracker.track(meta("old2"), deferred().promise);

    // "Reload": a new tracker over the same storage.
    const second = makeTracker(storage, 2000);
    second.tracker.subscribe(() => undefined);
    expect(second.tracker.getState().pending.map((e) => e.id)).toEqual(["old1", "old2"]);

    const live = deferred();
    second.tracker.track(meta("new"), live.promise);
    expect(second.tracker.getState().pending).toHaveLength(3);

    // waitForPendingWrites started at t=1500 resolved: the two old ones are gone, the live one stays.
    second.tracker.clearOrphans(1500);
    expect(second.tracker.getState().pending.map((e) => e.id)).toEqual(["new"]);
    live.resolve();
    await tick();
    expect(second.tracker.getState().pending).toHaveLength(0);
  });

  it("does not clear orphans queued after the wait started", () => {
    const { storage } = memoryStorage();
    makeTracker(storage, 3000).tracker.track(meta("late"), deferred().promise);
    const t = makeTracker(storage, 4000).tracker;
    t.subscribe(() => undefined);
    t.clearOrphans(2000);
    expect(t.getState().pending.map((e) => e.id)).toEqual(["late"]);
  });

  it("starts empty and keeps working when the stored value is corrupted", async () => {
    for (const raw of ["{", "garbage", '{"v":1,"pending":42}', "[]"]) {
      const { storage } = memoryStorage(raw);
      const { tracker } = makeTracker(storage);
      tracker.subscribe(() => undefined);
      expect(tracker.getState().pending, raw).toHaveLength(0);
      const d = deferred();
      tracker.track(meta("a"), d.promise);
      expect(tracker.getState().pending, raw).toHaveLength(1);
      d.resolve();
      await tick();
    }
  });

  it("keeps working in memory when storage throws", async () => {
    const storage: StorageLike = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    const { tracker } = makeTracker(storage);
    const d = deferred();
    tracker.track(meta("a"), d.promise);
    expect(tracker.getState().pending).toHaveLength(1);
    d.resolve();
    await tick();
    expect(tracker.getState().pending).toHaveLength(0);
    tracker.clear();
  });

  it("two tabs on one storage do not erase each other's entries", async () => {
    const { storage } = memoryStorage();
    const tabA = makeTracker(storage).tracker;
    const tabB = makeTracker(storage).tracker;
    const a = deferred();
    tabA.track(meta("fromA"), a.promise);
    tabB.track(meta("fromB"), deferred().promise);
    // B saw A's entry because it merges on top of the stored value.
    expect(tabB.getState().pending.map((e) => e.id).sort()).toEqual(["fromA", "fromB"]);

    a.resolve();
    await tick();
    tabB.reload();
    expect(tabB.getState().pending.map((e) => e.id)).toEqual(["fromB"]);
  });

  it("reload picks up a journal changed elsewhere", () => {
    const { storage, map } = memoryStorage();
    const { tracker } = makeTracker(storage);
    tracker.subscribe(() => undefined);
    map.set(
      JOURNAL_KEY,
      JSON.stringify({ v: 1, pending: [{ id: "x", kind: "k", label: "", at: 1 }], failed: [] }),
    );
    tracker.reload();
    expect(tracker.getState().pending.map((e) => e.id)).toEqual(["x"]);
  });
});

describe("SyncTracker.clear", () => {
  it("empties journal, failed list and storage, and ignores late settles", async () => {
    const { storage, map } = memoryStorage();
    const { tracker } = makeTracker(storage);
    const d = deferred();
    tracker.track(meta("a"), d.promise);
    tracker.track(meta("b"), Promise.reject(new Error("x")));
    await tick();
    expect(tracker.getState().failed).toHaveLength(1);

    tracker.clear();
    expect(tracker.getState().pending).toHaveLength(0);
    expect(tracker.getState().failed).toHaveLength(0);
    expect(map.has(JOURNAL_KEY)).toBe(false);

    d.reject(new Error("terminated"));
    await tick();
    expect(tracker.getState().failed).toHaveLength(0);
    expect(map.has(JOURNAL_KEY)).toBe(false);
  });
});

describe("SyncTracker connectivity", () => {
  it("flags a reconnect once after the connection returns", () => {
    const { tracker } = makeTracker(null);
    expect(tracker.consumeReconnect()).toBe(false);

    tracker.setBrowserOnline(false);
    expect(tracker.consumeReconnect()).toBe(false);
    tracker.setBrowserOnline(true);
    expect(tracker.consumeReconnect()).toBe(true);
    expect(tracker.consumeReconnect()).toBe(false);
  });

  it("does not flag a reconnect when the SDK sentinel first becomes known", () => {
    const { tracker } = makeTracker(null);
    tracker.setSdkConnected(true);
    expect(tracker.consumeReconnect()).toBe(false);
  });

  it("flags a reconnect after the sentinel was stuck on the cache", () => {
    const { tracker } = makeTracker(null);
    tracker.setSdkConnected(false);
    tracker.setSdkConnected(true);
    expect(tracker.consumeReconnect()).toBe(true);
  });

  it("does not flag while the browser is still offline", () => {
    const { tracker } = makeTracker(null);
    tracker.setBrowserOnline(false);
    tracker.setSdkConnected(false);
    tracker.setSdkConnected(true);
    expect(tracker.consumeReconnect()).toBe(false);
  });

  it("bumpDataVersion increments", () => {
    const { tracker } = makeTracker(null);
    tracker.bumpDataVersion();
    expect(tracker.getState().dataVersion).toBe(1);
  });

  it("returns a stable snapshot between changes", () => {
    const { tracker } = makeTracker(null);
    expect(tracker.getState()).toBe(tracker.getState());
    tracker.setBrowserOnline(true); // unchanged value: no new snapshot
    const s = tracker.getState();
    tracker.setBrowserOnline(true);
    expect(tracker.getState()).toBe(s);
  });
});
