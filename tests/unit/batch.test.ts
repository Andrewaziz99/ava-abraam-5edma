import { describe, expect, it } from "vitest";
import { BATCH_LIMIT, chunk } from "@/lib/batch";

describe("chunk", () => {
  it("returns no chunks for an empty list", () => {
    expect(chunk([])).toEqual([]);
  });

  it("keeps a short list in one chunk", () => {
    expect(chunk([1, 2, 3], 450)).toEqual([[1, 2, 3]]);
  });

  it("splits into chunks of at most `size`, keeping order", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("does not create an empty trailing chunk on an exact multiple", () => {
    expect(chunk([1, 2, 3, 4], 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("defaults to 450 per chunk", () => {
    expect(BATCH_LIMIT).toBe(450);
    const sizes = chunk(Array.from({ length: 451 }, (_, i) => i)).map((c) => c.length);
    expect(sizes).toEqual([450, 1]);
    const exact = chunk(Array.from({ length: 900 }, (_, i) => i)).map((c) => c.length);
    expect(exact).toEqual([450, 450]);
  });

  it("does not mutate the input", () => {
    const input = [1, 2, 3];
    chunk(input, 2);
    expect(input).toEqual([1, 2, 3]);
  });

  it("rejects an invalid size", () => {
    expect(() => chunk([1], 0)).toThrow(RangeError);
    expect(() => chunk([1], 1.5)).toThrow(RangeError);
  });
});
