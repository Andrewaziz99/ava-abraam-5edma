import { describe, expect, it } from "vitest";
import {
  buildMarks,
  countPresent,
  initialMarks,
  isDirty,
  isIsoDate,
  isSelectableDate,
  parseStoredMarks,
  pruneSelection,
  sameSelection,
  selectionKey,
  sessionId,
  startingMarks,
} from "@/lib/attendance";

describe("startingMarks (CR-002)", () => {
  it("uses the saved marks when exactly one category is selected", () => {
    expect(startingMarks(["a", "b"], [{ a: true, b: false }])).toEqual({ a: true, b: false });
  });

  it("defaults to all-absent for one category without a saved session", () => {
    expect(startingMarks(["a", "b"], [null])).toEqual({ a: false, b: false });
  });

  it("pre-fills nothing when several categories are selected, even if some sessions exist", () => {
    expect(startingMarks(["a", "b"], [{ a: true, b: true }, null])).toEqual({ a: false, b: false });
  });

  it("treats a member added after saving as absent", () => {
    expect(startingMarks(["a", "new"], [{ a: true }])).toEqual({ a: true, new: false });
  });
});

describe("sameSelection / selectionKey / pruneSelection", () => {
  it("compares selections regardless of order", () => {
    expect(sameSelection(["a", "b"], ["b", "a"])).toBe(true);
    expect(sameSelection(["a"], ["a", "b"])).toBe(false);
    expect(sameSelection([], [])).toBe(true);
    expect(sameSelection(["a", "a"], ["a"])).toBe(true);
  });

  it("builds an order-insensitive key including the date", () => {
    expect(selectionKey(["b", "a"], "2026-12-01")).toBe(selectionKey(["a", "b"], "2026-12-01"));
    expect(selectionKey(["a"], "2026-12-01")).not.toBe(selectionKey(["a"], "2026-12-02"));
    expect(selectionKey(["a"], "2026-12-01")).not.toBe(selectionKey(["a", "b"], "2026-12-01"));
  });

  it("drops unknown and duplicate IDs, keeping order", () => {
    expect(pruneSelection(["b", "x", "a", "b"], ["a", "b"])).toEqual(["b", "a"]);
  });
});

describe("sessionId", () => {
  it("is {categoryId}_{date}", () => {
    expect(sessionId("cat123", "2026-11-30")).toBe("cat123_2026-11-30");
  });
});

describe("isIsoDate / isSelectableDate", () => {
  it("accepts real calendar dates only", () => {
    expect(isIsoDate("2026-11-30")).toBe(true);
    expect(isIsoDate("2024-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("2026-00-10")).toBe(false);
    expect(isIsoDate("2026-11-00")).toBe(false);
    expect(isIsoDate("")).toBe(false);
    expect(isIsoDate("30/11/2026")).toBe(false);
  });

  it("blocks future dates (BR-07) and allows today and the past", () => {
    expect(isSelectableDate("2026-12-02", "2026-12-02")).toBe(true);
    expect(isSelectableDate("2026-12-01", "2026-12-02")).toBe(true);
    expect(isSelectableDate("2026-12-03", "2026-12-02")).toBe(false);
    expect(isSelectableDate("", "2026-12-02")).toBe(false);
  });
});

describe("initialMarks", () => {
  it("defaults everyone to absent without a saved session", () => {
    expect(initialMarks(["a", "b"], null)).toEqual({ a: false, b: false });
  });

  it("uses saved marks; a member added later is absent; removed members are dropped", () => {
    expect(initialMarks(["a", "b", "new"], { a: true, b: false, gone: true })).toEqual({
      a: true,
      b: false,
      new: false,
    });
  });
});

describe("buildMarks", () => {
  it("has exactly one boolean per current member", () => {
    expect(buildMarks(["a", "b"], { a: true, extra: true })).toEqual({ a: true, b: false });
  });

  it("handles 100 members", () => {
    const ids = Array.from({ length: 100 }, (_, i) => `m${i}`);
    const out = buildMarks(ids, { m5: true });
    expect(Object.keys(out)).toHaveLength(100);
    expect(countPresent(ids, out)).toBe(1);
  });
});

describe("countPresent", () => {
  it("counts only current members marked present", () => {
    expect(countPresent(["a", "b"], { a: true, b: false, gone: true })).toBe(1);
  });
});

describe("isDirty", () => {
  it("is false when marks equal the baseline", () => {
    expect(isDirty(["a", "b"], { a: true, b: false }, { a: true, b: false })).toBe(false);
  });

  it("is true after a toggle", () => {
    expect(isDirty(["a", "b"], { a: true, b: true }, { a: true, b: false })).toBe(true);
  });

  it("treats a missing baseline entry as absent", () => {
    expect(isDirty(["a", "new"], { a: true, new: false }, { a: true })).toBe(false);
    expect(isDirty(["a", "new"], { a: true, new: true }, { a: true })).toBe(true);
  });
});

describe("parseStoredMarks", () => {
  it("keeps booleans and drops anything else", () => {
    expect(parseStoredMarks({ a: true, b: false, c: "x", d: 1 })).toEqual({ a: true, b: false });
  });

  it("returns null for non-objects", () => {
    expect(parseStoredMarks(null)).toBeNull();
    expect(parseStoredMarks(undefined)).toBeNull();
    expect(parseStoredMarks([true])).toBeNull();
    expect(parseStoredMarks("x")).toBeNull();
  });
});
