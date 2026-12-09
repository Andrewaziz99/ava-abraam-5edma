import { describe, expect, it } from "vitest";
import { BATCH_LIMIT, chunk } from "@/lib/batch";
import { errorCode } from "@/lib/errors";
import {
  MAX_BATCH_SESSIONS,
  changeMeta,
  hasMarkFor,
  invalidInput,
  planSessionSave,
  sameItems,
  withMarkFor,
} from "@/lib/write-plan";

describe("changeMeta", () => {
  it("keeps the kind, collapses whitespace and trims the label, and sets no id", () => {
    const meta = changeMeta("member.add", "  Mina   \n Samy ");
    expect(meta).toEqual({ kind: "member.add", label: "Mina Samy" });
    expect("id" in meta).toBe(false);
  });

  it("cuts a long label to 80 characters, counting code points (no split emoji)", () => {
    const meta = changeMeta("category.add", "😀".repeat(100));
    expect(Array.from(meta.label)).toHaveLength(80);
    expect(meta.label).toBe("😀".repeat(80));
  });

  it("keeps Arabic names intact", () => {
    expect(changeMeta("member.rename", "مينا سامي").label).toBe("مينا سامي");
  });

  it("allows an empty label", () => {
    expect(changeMeta("class.create", "   ").label).toBe("");
  });
});

describe("invalidInput", () => {
  it("throws an error carrying the code, so dataErrorKey can map it", () => {
    try {
      invalidInput("bad", "app/invalid-id");
      expect.unreachable();
    } catch (e) {
      expect(errorCode(e)).toBe("app/invalid-id");
      expect((e as Error).message).toBe("bad");
    }
  });
});

describe("planSessionSave (CR-005: one doc per category, one batch)", () => {
  const marks = { m1: true, m2: false };

  it("builds one write per category with the id {categoryId}_{date}, in order, without updatedAt", () => {
    const plan = planSessionSave("cls1", "uid1", "2026-12-10", { catA: marks, catB: { m1: false, m2: false } });
    expect(plan).toEqual([
      {
        id: "catA_2026-12-10",
        data: { ownerUid: "uid1", categoryId: "catA", date: "2026-12-10", marks },
      },
      {
        id: "catB_2026-12-10",
        data: { ownerUid: "uid1", categoryId: "catB", date: "2026-12-10", marks: { m1: false, m2: false } },
      },
    ]);
    expect("updatedAt" in plan[0].data).toBe(false);
  });

  it("rejects an empty plan", () => {
    expect(() => planSessionSave("cls1", "uid1", "2026-12-10", {})).toThrowError(/Nothing to save/);
  });

  it("rejects a bad class id, category id or date with the matching code", () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return errorCode(e);
      }
      return "none";
    };
    expect(code(() => planSessionSave("bad id!", "u", "2026-12-10", { c: marks }))).toBe("app/invalid-id");
    expect(code(() => planSessionSave("cls1", "u", "2026-12-10", { "bad/id": marks }))).toBe("app/invalid-id");
    expect(code(() => planSessionSave("cls1", "u", "2026-02-30", { c: marks }))).toBe("app/invalid-date");
    expect(code(() => planSessionSave("cls1", "u", "", { c: marks }))).toBe("app/invalid-date");
  });

  it("rejects more categories than one batch may hold", () => {
    const many: Record<string, Record<string, boolean>> = {};
    for (let i = 0; i <= MAX_BATCH_SESSIONS; i += 1) many[`c${i}`] = marks;
    expect(() => planSessionSave("cls1", "u", "2026-12-10", many)).toThrowError(/Too many/);
  });

  it("does not mutate its input", () => {
    const input = { catA: { m1: true } };
    planSessionSave("cls1", "u", "2026-12-10", input);
    expect(input).toEqual({ catA: { m1: true } });
  });
});

describe("member delete cascade planning", () => {
  it("hasMarkFor is true for a true or false entry and false otherwise (untrusted data)", () => {
    expect(hasMarkFor({ a: true }, "a")).toBe(true);
    expect(hasMarkFor({ a: false }, "a")).toBe(true);
    expect(hasMarkFor({ a: true }, "b")).toBe(false);
    expect(hasMarkFor(null, "a")).toBe(false);
    expect(hasMarkFor("a", "a")).toBe(false);
    expect(hasMarkFor(undefined, "a")).toBe(false);
    expect(hasMarkFor({}, "toString")).toBe(false);
  });

  it("withMarkFor keeps only the sessions that hold an entry for the member, in order", () => {
    const sessions = [
      { id: "s1", marks: { a: true, b: false } },
      { id: "s2", marks: { b: true } },
      { id: "s3", marks: { a: false } },
      { id: "s4", marks: null },
    ];
    expect(withMarkFor(sessions, "a").map((s) => s.id)).toEqual(["s1", "s3"]);
    expect(withMarkFor([], "a")).toEqual([]);
  });

  it("a cascade over 1000 sessions becomes batches of at most 450 (one logical change, several batches)", () => {
    const sessions = Array.from({ length: 1000 }, (_, i) => ({ id: `s${i}`, marks: { a: true } }));
    const sizes = chunk(withMarkFor(sessions, "a")).map((g) => g.length);
    expect(BATCH_LIMIT).toBe(450);
    expect(sizes).toEqual([450, 450, 100]);
  });
});

describe("sameItems", () => {
  const a = [
    { id: "1", name: "Mina" },
    { id: "2", name: "Samy" },
  ];

  it("is true for the same ids and names in the same order", () => {
    expect(sameItems(a, [...a])).toBe(true);
    expect(sameItems([], [])).toBe(true);
  });

  it("is false when length, order, id or name differ", () => {
    expect(sameItems(a, a.slice(0, 1))).toBe(false);
    expect(sameItems(a, [a[1], a[0]])).toBe(false);
    expect(sameItems(a, [a[0], { id: "3", name: "Samy" }])).toBe(false);
    expect(sameItems(a, [a[0], { id: "2", name: "Sami" }])).toBe(false);
  });
});
