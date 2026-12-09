import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NOT_ON_DEVICE_CODE, errorCode } from "../../src/lib/errors";
import {
  SERVER_READ_TIMEOUT_MS,
  WARM_UP_INTERVAL_MS,
  addDays,
  cacheMissToNotOnDevice,
  chooseReadSource,
  isConnectivityError,
  isWarmDue,
  markWarmed,
  notOnDeviceError,
  parseWarmedAt,
  pickExistingSessions,
  readWithFallback,
  sessionsByDateQuery,
  warmUpRange,
} from "../../src/lib/read-helpers";

const err = (code: string) => Object.assign(new Error(code), { code });

describe("chooseReadSource", () => {
  it("uses the cache when offline and the server first when online", () => {
    expect(chooseReadSource(true)).toBe("cache");
    expect(chooseReadSource(false)).toBe("server-first");
  });
});

describe("isConnectivityError", () => {
  it("is true only for network-type codes", () => {
    expect(isConnectivityError(err("unavailable"))).toBe(true);
    expect(isConnectivityError(err("deadline-exceeded"))).toBe(true);
    expect(isConnectivityError(err("permission-denied"))).toBe(false);
    expect(isConnectivityError(new Error("x"))).toBe(false);
  });
});

describe("readWithFallback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("offline: answers from the cache and never calls the server", async () => {
    const server = vi.fn(() => Promise.resolve("server"));
    const cache = vi.fn(() => Promise.resolve("cache"));
    await expect(readWithFallback({ server, cache }, { offline: true })).resolves.toBe("cache");
    expect(server).not.toHaveBeenCalled();
  });

  it("online: the server answer wins and the cache is not read", async () => {
    const server = vi.fn(() => Promise.resolve("server"));
    const cache = vi.fn(() => Promise.resolve("cache"));
    await expect(readWithFallback({ server, cache }, { offline: false })).resolves.toBe("server");
    expect(cache).not.toHaveBeenCalled();
  });

  it("online: falls back to the cache after the timeout (default 4 s)", async () => {
    expect(SERVER_READ_TIMEOUT_MS).toBe(4_000);
    const server = vi.fn(() => new Promise<string>(() => undefined)); // never answers
    const cache = vi.fn(() => Promise.resolve("cache"));
    const pending = readWithFallback({ server, cache }, { offline: false });
    await vi.advanceTimersByTimeAsync(3_999);
    expect(cache).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toBe("cache");
  });

  it("online: a late server failure after the timeout is not an unhandled rejection", async () => {
    let fail: (e: unknown) => void = () => undefined;
    const server = () =>
      new Promise<string>((_, reject) => {
        fail = reject;
      });
    const pending = readWithFallback({ server, cache: () => Promise.resolve("cache") }, { offline: false, timeoutMs: 10 });
    await vi.advanceTimersByTimeAsync(10);
    await expect(pending).resolves.toBe("cache");
    fail(err("unavailable"));
    await vi.advanceTimersByTimeAsync(0);
  });

  it("online: a connectivity error falls back to the cache at once", async () => {
    const server = () => Promise.reject(err("unavailable"));
    await expect(
      readWithFallback({ server, cache: () => Promise.resolve("cache") }, { offline: false }),
    ).resolves.toBe("cache");
  });

  it("online: permission-denied is rethrown (keeps 'Class not found')", async () => {
    const cache = vi.fn(() => Promise.resolve("cache"));
    await expect(
      readWithFallback({ server: () => Promise.reject(err("permission-denied")), cache }, { offline: false }),
    ).rejects.toMatchObject({ code: "permission-denied" });
    expect(cache).not.toHaveBeenCalled();
  });

  it("a synchronous throw in the server read is handled like a rejection", async () => {
    const server = (): Promise<string> => {
      throw err("unavailable");
    };
    await expect(
      readWithFallback({ server, cache: () => Promise.resolve("cache") }, { offline: false }),
    ).resolves.toBe("cache");
  });

  it("offline: a cache failure is passed on", async () => {
    await expect(
      readWithFallback(
        { server: () => Promise.resolve("s"), cache: () => Promise.reject(notOnDeviceError()) },
        { offline: true },
      ),
    ).rejects.toMatchObject({ code: NOT_ON_DEVICE_CODE });
  });
});

describe("not on this device", () => {
  it("a cache miss (unavailable) becomes NOT_ON_DEVICE_CODE; other errors pass through", () => {
    expect(() => cacheMissToNotOnDevice(err("unavailable"))).toThrow();
    try {
      cacheMissToNotOnDevice(err("unavailable"));
    } catch (e) {
      expect(errorCode(e)).toBe(NOT_ON_DEVICE_CODE);
    }
    try {
      cacheMissToNotOnDevice(err("permission-denied"));
    } catch (e) {
      expect(errorCode(e)).toBe("permission-denied");
    }
  });
});

describe("sessionsByDateQuery (attendance load, CR-005)", () => {
  it("is one query: class sessions, ownerUid == uid and date == date, equality only", () => {
    const q = sessionsByDateQuery("cls1", "u1", "2026-12-09");
    expect(q.path).toEqual(["classes", "cls1", "sessions"]);
    expect(q.where).toEqual([
      ["ownerUid", "==", "u1"],
      ["date", "==", "2026-12-09"],
    ]);
    // No range or inequality filter, so no composite index is required.
    expect(q.where.every(([, op]) => op === "==")).toBe(true);
  });
});

describe("pickExistingSessions", () => {
  const docs = [
    { id: "catA_2026-12-09", marks: { m1: true, m2: false } },
    { id: "gone_2026-12-09", marks: { m1: true } },
  ];

  it("maps each category to its marks, null when it has no session, and ignores other documents", () => {
    expect(pickExistingSessions(["catA", "catB"], "2026-12-09", docs)).toEqual({
      catA: { m1: true, m2: false },
      catB: null,
    });
  });

  it("an empty result (uncached date offline) gives null for every category", () => {
    expect(pickExistingSessions(["catA", "catB"], "2026-12-09", [])).toEqual({ catA: null, catB: null });
  });

  it("drops non-boolean marks and treats a malformed marks field as an empty session", () => {
    const out = pickExistingSessions(["catA", "catB"], "2026-12-09", [
      { id: "catA_2026-12-09", marks: { m1: true, m2: "x" } },
      { id: "catB_2026-12-09", marks: "oops" },
    ]);
    expect(out).toEqual({ catA: { m1: true }, catB: {} });
  });

  it("duplicate category ids give one entry", () => {
    expect(Object.keys(pickExistingSessions(["catA", "catA"], "2026-12-09", docs))).toEqual(["catA"]);
  });
});

describe("warm-up helpers", () => {
  it("addDays crosses month and year boundaries", () => {
    expect(addDays("2026-12-09", -1)).toBe("2026-12-08");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("warmUpRange covers the last 90 days including today", () => {
    expect(warmUpRange("2026-12-09")).toEqual({ from: "2026-09-11", to: "2026-12-09" });
    expect(warmUpRange("2026-12-09", 1)).toEqual({ from: "2026-12-09", to: "2026-12-09" });
  });

  it("parseWarmedAt is defensive", () => {
    expect(parseWarmedAt(null)).toEqual({});
    expect(parseWarmedAt("not json")).toEqual({});
    expect(parseWarmedAt("[1,2]")).toEqual({});
    expect(parseWarmedAt('{"a":5,"b":"x","c":null}')).toEqual({ a: 5 });
  });

  it("isWarmDue: never warmed, older than 12 h, exactly 12 h, recent, and a clock in the past", () => {
    const now = 1_000_000_000_000;
    expect(isWarmDue({}, "a", now)).toBe(true);
    expect(isWarmDue({ a: now - WARM_UP_INTERVAL_MS - 1 }, "a", now)).toBe(true);
    expect(isWarmDue({ a: now - WARM_UP_INTERVAL_MS }, "a", now)).toBe(true);
    expect(isWarmDue({ a: now - WARM_UP_INTERVAL_MS + 1 }, "a", now)).toBe(false);
    expect(isWarmDue({ a: now + 5_000 }, "a", now)).toBe(true);
    expect(isWarmDue({ a: now }, "b", now)).toBe(true);
  });

  it("markWarmed stamps one class without mutating the input", () => {
    const input = { a: 1 };
    const out = markWarmed(input, "b", 2);
    expect(out).toEqual({ a: 1, b: 2 });
    expect(input).toEqual({ a: 1 });
  });
});
