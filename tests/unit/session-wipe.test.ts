import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LAST_UID_KEY,
  WIPE_LOCAL_KEYS,
  clearSessionKeys,
  deleteFirestoreDatabases,
  firestoreDatabaseNames,
  planAfterFlush,
  planLogout,
  settledWithin,
  uidChangeAction,
} from "../../src/lib/session-wipe";
import { WARMED_AT_KEY } from "../../src/lib/read-helpers";
import { JOURNAL_KEY } from "../../src/lib/sync/journal";

describe("planLogout", () => {
  it("wipes at once when nothing is pending, online or not", () => {
    expect(planLogout(true, 0)).toBe("wipe");
    expect(planLogout(false, 0)).toBe("wipe");
  });
  it("flushes first when online with pending changes", () => {
    expect(planLogout(true, 3)).toBe("flush");
  });
  it("asks when offline with pending changes", () => {
    expect(planLogout(false, 1)).toBe("confirm");
  });
});

describe("planAfterFlush", () => {
  it("wipes when the flush finished", () => {
    expect(planAfterFlush(true, 2)).toBe("wipe");
  });
  it("wipes when the flush timed out but nothing is pending any more", () => {
    expect(planAfterFlush(false, 0)).toBe("wipe");
  });
  it("asks when the flush timed out with changes still pending", () => {
    expect(planAfterFlush(false, 2)).toBe("confirm");
  });
});

describe("uidChangeAction", () => {
  it("adopts without a wipe when there is no last uid (v0.1 user)", () => {
    expect(uidChangeAction(null, "a")).toBe("adopt");
    expect(uidChangeAction(undefined, "a")).toBe("adopt");
    expect(uidChangeAction("", "a")).toBe("adopt");
  });
  it("does nothing for the same uid", () => {
    expect(uidChangeAction("a", "a")).toBe("none");
  });
  it("wipes for a different uid", () => {
    expect(uidChangeAction("a", "b")).toBe("wipe");
  });
});

describe("settledWithin", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is true when the promise resolves in time", async () => {
    await expect(settledWithin(Promise.resolve(), 5000)).resolves.toBe(true);
  });
  it("is false on timeout", async () => {
    const result = settledWithin(new Promise(() => undefined), 5000);
    await vi.advanceTimersByTimeAsync(5000);
    await expect(result).resolves.toBe(false);
  });
  it("is false (not a rejection) when the promise rejects", async () => {
    await expect(settledWithin(Promise.reject(new Error("x")), 5000)).resolves.toBe(false);
  });
});

describe("clearSessionKeys", () => {
  it("removes journal, warm-up and last-uid keys but nothing else", () => {
    const store = new Map<string, string>([
      [JOURNAL_KEY, "j"],
      [WARMED_AT_KEY, "w"],
      [LAST_UID_KEY, "u"],
      ["5edma.wipe", "1"],
      ["other", "x"],
    ]);
    clearSessionKeys({ removeItem: (k) => void store.delete(k) });
    expect([...store.keys()].sort()).toEqual(["5edma.wipe", "other"]);
    expect(WIPE_LOCAL_KEYS).toEqual([JOURNAL_KEY, WARMED_AT_KEY, LAST_UID_KEY]);
  });
  it("never throws", () => {
    expect(() =>
      clearSessionKeys({
        removeItem: () => {
          throw new Error("blocked");
        },
      }),
    ).not.toThrow();
    expect(() => clearSessionKeys(null)).not.toThrow();
  });
});

describe("firestoreDatabaseNames", () => {
  it("keeps only Firestore databases", () => {
    expect(
      firestoreDatabaseNames(["firestore/[DEFAULT]/p/main", "firebaseLocalStorageDb", null, undefined, "5edma-probe"]),
    ).toEqual(["firestore/[DEFAULT]/p/main"]);
  });
});

describe("deleteFirestoreDatabases", () => {
  function fakeFactory(names: string[] | null, fail: string[] = []) {
    const deleted: string[] = [];
    const factory = {
      deleteDatabase(name: string) {
        const request: { onsuccess?: () => void; onerror?: () => void } = {};
        queueMicrotask(() => {
          if (fail.includes(name)) request.onerror?.();
          else {
            deleted.push(name);
            request.onsuccess?.();
          }
        });
        return request;
      },
      ...(names ? { databases: async () => names.map((name) => ({ name })) } : {}),
    } as unknown as IDBFactory;
    return { factory, deleted };
  }

  it("deletes listed Firestore databases and the fallback names once, never the auth database", async () => {
    const { factory, deleted } = fakeFactory([
      "firestore/[DEFAULT]/p/main",
      "firebaseLocalStorageDb",
      "firestore/[DEFAULT]/q/main",
    ]);
    await expect(deleteFirestoreDatabases(factory, ["firestore/[DEFAULT]/p/main"])).resolves.toBe(true);
    expect(deleted.sort()).toEqual(["firestore/[DEFAULT]/p/main", "firestore/[DEFAULT]/q/main"]);
  });
  it("uses the fallback names when the browser cannot list databases", async () => {
    const { factory, deleted } = fakeFactory(null);
    await expect(deleteFirestoreDatabases(factory, ["firestore/[DEFAULT]/p/main"])).resolves.toBe(true);
    expect(deleted).toEqual(["firestore/[DEFAULT]/p/main"]);
  });
  it("reports failure when one delete fails", async () => {
    const { factory } = fakeFactory(["firestore/a/main"], ["firestore/a/main"]);
    await expect(deleteFirestoreDatabases(factory)).resolves.toBe(false);
  });
  it("is a no-op without IndexedDB", async () => {
    await expect(deleteFirestoreDatabases(undefined)).resolves.toBe(true);
  });
});
