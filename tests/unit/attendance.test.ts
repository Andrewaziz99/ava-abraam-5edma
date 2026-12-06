import { describe, expect, it } from "vitest";
import {
  buildGrid,
  buildMarks,
  countChecked,
  countPresent,
  initialMarks,
  isDirty,
  isGridDirty,
  isCompleteDate,
  isIsoDate,
  isSelectableDate,
  MIN_DATE,
  parseStoredMarks,
  sessionId,
  sessionsToWrite,
  toggleCell,
} from "@/lib/attendance";

describe("buildGrid (CR-005)", () => {
  it("prefills each category from its saved marks; a category without a session is all unchecked", () => {
    expect(buildGrid(["a", "b"], ["c1", "c2"], { c1: { a: true, b: false }, c2: null })).toEqual({
      c1: { a: true, b: false },
      c2: { a: false, b: false },
    });
  });

  it("treats a missing category entry as no session and a member added later as unchecked", () => {
    expect(buildGrid(["a", "new"], ["c1", "c2"], { c1: { a: true } })).toEqual({
      c1: { a: true, new: false },
      c2: { a: false, new: false },
    });
  });

  it("handles 10 categories x 100 members", () => {
    const m = Array.from({ length: 100 }, (_, i) => `m${i}`);
    const c = Array.from({ length: 10 }, (_, i) => `c${i}`);
    const g = buildGrid(m, c, {});
    expect(Object.keys(g)).toHaveLength(10);
    expect(countChecked(m, c, g)).toBe(0);
  });
});

describe("toggleCell / countChecked", () => {
  it("flips one cell without mutating the input", () => {
    const g = buildGrid(["a", "b"], ["c1", "c2"], {});
    const g2 = toggleCell(g, "c2", "b");
    expect(g2.c2).toEqual({ a: false, b: true });
    expect(g2.c1).toEqual({ a: false, b: false });
    expect(g.c2).toEqual({ a: false, b: false });
    expect(toggleCell(g2, "c2", "b").c2).toEqual({ a: false, b: false });
  });

  it("counts checked cells across categories, current members only", () => {
    const g = { c1: { a: true, b: true, gone: true }, c2: { a: true, b: false } };
    expect(countChecked(["a", "b"], ["c1", "c2"], g)).toBe(3);
    expect(countChecked(["a", "b"], ["c1", "c2", "c3"], g)).toBe(3);
  });
});

describe("isGridDirty", () => {
  const base = buildGrid(["a", "b"], ["c1", "c2"], { c1: { a: true } });

  it("is false when nothing changed", () => {
    expect(isGridDirty(["a", "b"], ["c1", "c2"], base, base)).toBe(false);
  });

  it("is true when any cell in any category changed", () => {
    expect(isGridDirty(["a", "b"], ["c1", "c2"], toggleCell(base, "c2", "b"), base)).toBe(true);
    expect(isGridDirty(["a", "b"], ["c1", "c2"], toggleCell(base, "c1", "a"), base)).toBe(true);
  });

  it("is false again after toggling a cell twice", () => {
    expect(isGridDirty(["a", "b"], ["c1", "c2"], toggleCell(toggleCell(base, "c2", "a"), "c2", "a"), base)).toBe(false);
  });
});

describe("sessionsToWrite", () => {
  const members = ["a", "b"];
  const cats = ["c1", "c2", "c3"];

  it("writes only categories with a check or an existing session; each holds all members", () => {
    const grid = buildGrid(members, cats, {});
    const checked = toggleCell(grid, "c1", "a");
    const out = sessionsToWrite(members, cats, checked, { c1: null, c2: { a: true, b: false }, c3: null });
    expect(out).toEqual({ c1: { a: true, b: false }, c2: { a: false, b: false } });
  });

  it("overwrites an existing session that was fully unchecked", () => {
    const grid = buildGrid(members, cats, { c2: { a: true } });
    const cleared = toggleCell(grid, "c2", "a");
    expect(sessionsToWrite(members, cats, cleared, { c2: { a: true } })).toEqual({ c2: { a: false, b: false } });
  });

  it("writes nothing with no checks and no existing sessions", () => {
    expect(sessionsToWrite(members, cats, buildGrid(members, cats, {}), {})).toEqual({});
  });

  it("drops marks of removed members", () => {
    const out = sessionsToWrite(["a"], ["c1"], { c1: { a: true, gone: true } }, {});
    expect(out).toEqual({ c1: { a: true } });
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

  it("rejects the intermediate dates produced while typing a year (BUG-005)", () => {
    for (const partial of ["0002-12-02", "0020-12-02", "0202-12-02", "2019-12-31"]) {
      expect(isIsoDate(partial), partial).toBe(true);
      expect(isCompleteDate(partial), partial).toBe(false);
      expect(isSelectableDate(partial, "2026-12-02"), partial).toBe(false);
    }
    expect(isCompleteDate(MIN_DATE)).toBe(true);
    expect(isCompleteDate("2026-12-02")).toBe(true);
    expect(isCompleteDate("20255-12-02")).toBe(false);
    expect(isCompleteDate("")).toBe(false);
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
