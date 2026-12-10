import { describe, expect, it, vi } from "vitest";
import { createFlusher } from "@/lib/sync/flusher";

const tick = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("createFlusher", () => {
  it("runs the wait and reports the start time when it settles", async () => {
    const d = deferred();
    const wait = vi.fn(() => d.promise);
    const onSettled = vi.fn();
    const flush = createFlusher(wait, onSettled, () => 123);
    flush();
    expect(wait).toHaveBeenCalledTimes(1);
    expect(onSettled).not.toHaveBeenCalled();
    d.resolve();
    await tick();
    expect(onSettled).toHaveBeenCalledWith(123);
  });

  it("does not stack waits: triggers during a run cause one more run afterwards", async () => {
    const waits = [deferred(), deferred()];
    let n = 0;
    const wait = vi.fn(() => waits[n++].promise);
    const flush = createFlusher(wait, () => undefined);
    flush();
    flush();
    flush();
    expect(wait).toHaveBeenCalledTimes(1);
    waits[0].resolve();
    await tick();
    expect(wait).toHaveBeenCalledTimes(2);
    waits[1].resolve();
    await tick();
    expect(wait).toHaveBeenCalledTimes(2);
  });

  it("recovers from a rejected wait without calling onSettled", async () => {
    const d = deferred();
    const onSettled = vi.fn();
    const wait = vi.fn().mockReturnValueOnce(d.promise).mockResolvedValue(undefined);
    const flush = createFlusher(wait, onSettled);
    flush();
    d.reject(new Error("terminated"));
    await tick();
    expect(onSettled).not.toHaveBeenCalled();
    flush();
    await tick();
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it("survives a wait that throws synchronously and a listener that throws", async () => {
    const wait = vi.fn(() => {
      throw new Error("sync throw");
    });
    const flush = createFlusher(wait, () => undefined);
    flush();
    await tick();
    flush();
    await tick();
    expect(wait).toHaveBeenCalledTimes(2);

    const flush2 = createFlusher(() => Promise.resolve(), () => {
      throw new Error("listener");
    });
    flush2();
    await tick();
  });
});
