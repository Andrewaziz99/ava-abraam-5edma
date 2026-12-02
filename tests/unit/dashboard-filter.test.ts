import { describe, expect, it } from "vitest";
import { aggregate } from "@/lib/dashboard";
import {
  ALL_CATEGORIES,
  defaultRange,
  effectiveSelection,
  filterByCategories,
  firstOfMonth,
  rangeStatus,
  toggleCategory,
} from "@/lib/dashboard-filter";

describe("multi-category filter (CR-001)", () => {
  const sessions = [
    { categoryId: "a", marks: { m1: true, m2: false } },
    { categoryId: "b", marks: { m1: true, m2: true } },
    { categoryId: "c", marks: { m1: false, m2: false } },
    { categoryId: "a", marks: { m1: true, m2: true } },
  ];

  it("keeps every session when nothing is selected", () => {
    expect(filterByCategories(sessions, [])).toHaveLength(4);
  });

  it("returns the union of the selected categories", () => {
    expect(filterByCategories(sessions, ["a", "c"]).map((s) => s.categoryId)).toEqual(["a", "c", "a"]);
  });

  it("returns nothing for an unknown category and does not mutate the input", () => {
    expect(filterByCategories(sessions, ["zzz"])).toEqual([]);
    expect(sessions).toHaveLength(4);
  });

  it("counts sessions and marks over the union only", () => {
    const members = [
      { id: "m1", name: "A" },
      { id: "m2", name: "B" },
    ];
    const r = aggregate(members, filterByCategories(sessions, ["a", "b"]), "en");
    expect(r.sessionCount).toBe(3);
    expect(r.rows.find((x) => x.id === "m1")).toMatchObject({ present: 3, absent: 0, pct: 100 });
    expect(r.rows.find((x) => x.id === "m2")).toMatchObject({ present: 2, absent: 1, pct: 67 });
  });

  it("toggles a category in and out", () => {
    expect(toggleCategory([], "a")).toEqual(["a"]);
    expect(toggleCategory(["a", "b"], "a")).toEqual(["b"]);
  });

  it("drops selected categories that no longer exist, and duplicates", () => {
    expect(effectiveSelection(["a", "gone", "a", "b"], ["a", "b", "c"])).toEqual(["a", "b"]);
    expect(effectiveSelection(["gone"], ["a"])).toEqual([]);
  });
});

describe("firstOfMonth / defaultRange", () => {
  it("returns the 1st of the same month", () => {
    expect(firstOfMonth("2026-12-02")).toBe("2026-12-01");
    expect(firstOfMonth("2026-02-28")).toBe("2026-02-01");
  });

  it("is already the 1st on the 1st", () => {
    expect(defaultRange("2027-01-01")).toEqual({ from: "2027-01-01", to: "2027-01-01" });
  });

  it("defaults to 1st of month through today", () => {
    expect(defaultRange("2026-11-30")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });
});

describe("rangeStatus", () => {
  it("accepts From before or equal To", () => {
    expect(rangeStatus("2026-11-01", "2026-11-30")).toBe("ok");
    expect(rangeStatus("2026-11-05", "2026-11-05")).toBe("ok");
  });

  it("rejects From after To", () => {
    expect(rangeStatus("2026-11-30", "2026-11-01")).toBe("invalid");
  });

  it("rejects empty or impossible dates", () => {
    expect(rangeStatus("", "2026-11-01")).toBe("invalid");
    expect(rangeStatus("2026-11-01", "2026-02-30")).toBe("invalid");
  });

  it("works across a year boundary", () => {
    expect(rangeStatus("2026-12-31", "2027-01-01")).toBe("ok");
  });
});

describe("ALL_CATEGORIES", () => {
  it("is not a valid Firestore auto-ID shape used for a category", () => {
    expect(ALL_CATEGORIES).toBe("all");
  });
});
