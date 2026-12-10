import { afterEach, describe, expect, it, vi } from "vitest";
import { probeIndexedDb } from "@/lib/storage-probe";

type Mode = "ok" | "open-error" | "open-throws" | "tx-abort" | "hang" | "blocked";

function fakeFactory(mode: Mode) {
  const deleted: string[] = [];
  let closed = 0;
  const factory = {
    open() {
      if (mode === "open-throws") throw new Error("SecurityError");
      const request: Record<string, unknown> & { result?: unknown } = {};
      queueMicrotask(() => {
        if (mode === "hang") return;
        if (mode === "open-error") return (request.onerror as () => void)?.();
        if (mode === "blocked") return (request.onblocked as () => void)?.();
        const tx: Record<string, unknown> = {};
        const db = {
          createObjectStore: () => undefined,
          close: () => {
            closed++;
          },
          transaction: () => {
            queueMicrotask(() => {
              if (mode === "tx-abort") (tx.onabort as () => void)?.();
              else (tx.oncomplete as () => void)?.();
            });
            tx.objectStore = () => ({ put: () => undefined });
            return tx;
          },
        };
        request.result = db;
        (request.onupgradeneeded as () => void)?.();
        (request.onsuccess as () => void)?.();
      });
      return request;
    },
    deleteDatabase(name: string) {
      deleted.push(name);
      return {};
    },
  };
  return { factory: factory as unknown as IDBFactory, deleted, closed: () => closed };
}

describe("probeIndexedDb", () => {
  afterEach(() => vi.useRealTimers());

  it("is false when IndexedDB does not exist", async () => {
    await expect(probeIndexedDb(undefined)).resolves.toBe(false);
    await expect(probeIndexedDb(null)).resolves.toBe(false);
  });

  it("is true when a throwaway database can be written, and cleans it up", async () => {
    const f = fakeFactory("ok");
    await expect(probeIndexedDb(f.factory)).resolves.toBe(true);
    expect(f.deleted).toEqual(["5edma-probe"]);
    expect(f.closed()).toBe(1);
  });

  it("is false when opening fails, throws, is blocked, or the transaction aborts", async () => {
    for (const mode of ["open-error", "open-throws", "blocked", "tx-abort"] as const) {
      await expect(probeIndexedDb(fakeFactory(mode).factory), mode).resolves.toBe(false);
    }
  });

  it("gives up after the timeout when nothing answers", async () => {
    vi.useFakeTimers();
    const pending = probeIndexedDb(fakeFactory("hang").factory, 500);
    await vi.advanceTimersByTimeAsync(500);
    await expect(pending).resolves.toBe(false);
  });
});
