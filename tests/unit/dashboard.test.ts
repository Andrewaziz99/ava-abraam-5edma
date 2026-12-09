import { describe, expect, it } from "vitest";
import { aggregate, dropOrphanSessions, percentage } from "../../src/lib/dashboard";
import type { DashboardSession } from "../../src/lib/dashboard";

const member = (id: string, name = id) => ({ id, name });
const session = (marks: Record<string, boolean>): DashboardSession => ({ marks });

describe("aggregate: percentage (BR-06)", () => {
  it("3 present / 1 absent gives 75%", () => {
    const sessions = [session({ a: true }), session({ a: true }), session({ a: true }), session({ a: false })];
    const { rows, sessionCount } = aggregate([member("a")], sessions, "en");
    expect(rows).toEqual([{ id: "a", name: "a", present: 3, absent: 1, pct: 75 }]);
    expect(sessionCount).toBe(4);
  });

  it("no records gives a null percentage (UI shows the dash)", () => {
    const { rows } = aggregate([member("a")], [session({})], "en");
    expect(rows[0]).toMatchObject({ present: 0, absent: 0, pct: null });
  });

  it("no sessions at all: rows exist with null pct and sessionCount is 0", () => {
    const { rows, sessionCount } = aggregate([member("a"), member("b")], [], "en");
    expect(sessionCount).toBe(0);
    expect(rows.map((r) => r.pct)).toEqual([null, null]);
  });

  it("no members gives no rows but still counts sessions", () => {
    expect(aggregate([], [session({ x: true })], "en")).toEqual({ rows: [], sessionCount: 1 });
  });

  it("0 present / 2 absent is 0%, not null", () => {
    const { rows } = aggregate([member("a")], [session({ a: false }), session({ a: false })], "en");
    expect(rows[0].pct).toBe(0);
  });

  it("all present is 100%", () => {
    const { rows } = aggregate([member("a")], [session({ a: true })], "en");
    expect(rows[0].pct).toBe(100);
  });

  it("rounds to a whole number (1/3 -> 33, 2/3 -> 67, half rounds up)", () => {
    expect(percentage(1, 2)).toBe(33);
    expect(percentage(2, 1)).toBe(67);
    expect(percentage(1, 7)).toBe(13); // 12.5
    expect(percentage(5, 3)).toBe(63); // 62.5
    expect(percentage(0, 0)).toBeNull();
  });

  it("rounds inside aggregate too", () => {
    const sessions = [session({ a: true }), session({ a: false }), session({ a: false })];
    expect(aggregate([member("a")], sessions, "en").rows[0].pct).toBe(33);
  });
});

describe("aggregate: members and marks", () => {
  it("ignores mark IDs that are not current members", () => {
    const sessions = [session({ a: true, deleted: false, ghost: true })];
    const { rows } = aggregate([member("a")], sessions, "en");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "a", present: 1, absent: 0, pct: 100 });
  });

  it("does not treat prototype keys as members", () => {
    const sessions = [session({ constructor: true, toString: false })];
    const { rows } = aggregate([member("a")], sessions, "en");
    expect(rows[0]).toMatchObject({ present: 0, absent: 0, pct: null });
  });

  it("a member added later is not penalised for earlier sessions", () => {
    const sessions = [
      session({ old: true }), // before "new" joined
      session({ old: true }),
      session({ old: true, new: true }), // after joining
      session({ old: false, new: true }),
    ];
    const { rows } = aggregate([member("old"), member("new")], sessions, "en");
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(byId.new).toMatchObject({ present: 2, absent: 0, pct: 100 });
    expect(byId.old).toMatchObject({ present: 3, absent: 1, pct: 75 });
  });

  it("a member added after every session has null pct", () => {
    const { rows } = aggregate([member("new")], [session({ old: true })], "en");
    expect(rows[0].pct).toBeNull();
  });

  it("counts several members across sessions independently", () => {
    const sessions = [session({ a: true, b: false }), session({ a: true, b: true })];
    const { rows } = aggregate([member("a"), member("b")], sessions, "en");
    expect(rows.map((r) => [r.id, r.pct])).toEqual([
      ["a", 100],
      ["b", 50],
    ]);
  });

  it("ignores non-boolean mark values", () => {
    const bad = { a: "yes" as unknown as boolean, b: null as unknown as boolean };
    const { rows } = aggregate([member("a"), member("b")], [session(bad)], "en");
    expect(rows.map((r) => r.pct)).toEqual([null, null]);
  });

  it("does not mutate its inputs", () => {
    const members = [member("b", "B"), member("a", "A")];
    const sessions = [session({ a: true })];
    const membersCopy = structuredClone(members);
    const sessionsCopy = structuredClone(sessions);
    aggregate(members, sessions, "en");
    expect(members).toEqual(membersCopy);
    expect(sessions).toEqual(sessionsCopy);
  });
});

describe("dropOrphanSessions (ADR-002 section 3)", () => {
  const s = (categoryId: string, marks: Record<string, boolean> = {}) => ({ categoryId, marks });

  it("keeps only sessions of categories that still exist", () => {
    const kept = dropOrphanSessions([s("a"), s("gone"), s("b")], ["a", "b"]);
    expect(kept.map((x) => x.categoryId)).toEqual(["a", "b"]);
  });

  it("orphans are not counted in the session count or the marks", () => {
    const sessions = dropOrphanSessions([s("a", { m: true }), s("gone", { m: true })], ["a"]);
    const { rows, sessionCount } = aggregate([member("m")], sessions, "en");
    expect(sessionCount).toBe(1);
    expect(rows[0]).toMatchObject({ present: 1, absent: 0 });
  });

  it("no categories left means no sessions", () => {
    expect(dropOrphanSessions([s("a")], [])).toEqual([]);
  });

  it("does not mutate the input", () => {
    const input = [s("a"), s("gone")];
    dropOrphanSessions(input, ["a"]);
    expect(input).toHaveLength(2);
  });
});

describe("aggregate: sorting", () => {
  it("sorts Arabic names alphabetically", () => {
    const members = [member("1", "جورجيوس"), member("2", "أنطونيوس"), member("3", "بولس")];
    const { rows } = aggregate(members, [], "ar");
    expect(rows.map((r) => r.name)).toEqual(["أنطونيوس", "بولس", "جورجيوس"]);
  });

  it("sorts English names ignoring case", () => {
    const members = [member("1", "mark"), member("2", "Andrew"), member("3", "Peter")];
    const { rows } = aggregate(members, [], "en");
    expect(rows.map((r) => r.name)).toEqual(["Andrew", "mark", "Peter"]);
  });

  it("sorting does not change which counts belong to which member", () => {
    const members = [member("z", "ب"), member("y", "أ")];
    const { rows } = aggregate(members, [session({ z: true, y: false })], "ar");
    expect(rows.map((r) => [r.id, r.pct])).toEqual([
      ["y", 0],
      ["z", 100],
    ]);
  });
});
