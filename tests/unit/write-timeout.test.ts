import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WRITE_TIMEOUT_MS, isOffline, withWriteTimeout } from "@/lib/write-timeout";

function setOnline(value: boolean | undefined) {
  if (value === undefined) vi.stubGlobal("navigator", undefined);
  else vi.stubGlobal("navigator", { onLine: value });
}

describe("withWriteTimeout (BUG-002, temporary guard)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setOnline(true);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("returns the value of a write that settles in time", async () => {
    await expect(withWriteTimeout(() => Promise.resolve(42))).resolves.toBe(42);
  });

  it("passes through the write's own error", async () => {
    await expect(withWriteTimeout(() => Promise.reject(new Error("denied")))).rejects.toThrow("denied");
  });

  it("rejects with code unavailable when the write never settles", async () => {
    const pending = withWriteTimeout(() => new Promise<never>(() => {}));
    const assertion = expect(pending).rejects.toMatchObject({ code: "unavailable" });
    await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);
    await assertion;
  });

  it("does not time out before the limit", async () => {
    let settled = false;
    const pending = withWriteTimeout(() => new Promise<never>(() => {})).catch(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(settled).toBe(true);
  });

  it("fails immediately offline without starting the write", async () => {
    setOnline(false);
    const start = vi.fn(() => Promise.resolve(1));
    await expect(withWriteTimeout(start)).rejects.toMatchObject({ code: "unavailable" });
    expect(start).not.toHaveBeenCalled();
  });
});

describe("isOffline", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is true only when navigator.onLine is false", () => {
    setOnline(false);
    expect(isOffline()).toBe(true);
    setOnline(true);
    expect(isOffline()).toBe(false);
    setOnline(undefined);
    expect(isOffline()).toBe(false);
  });
});
