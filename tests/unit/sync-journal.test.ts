import { describe, expect, it } from "vitest";
import {
  JOURNAL_KEY,
  MAX_FAILED,
  MAX_ID,
  MAX_LABEL,
  MAX_PENDING,
  applyDelta,
  emptyJournal,
  makeEntry,
  parseJournal,
  serializeJournal,
  toFailed,
  type FailedEntry,
  type JournalEntry,
} from "@/lib/sync/journal";

const entry = (id: string, at = 1000): JournalEntry => ({ id, kind: "member.add", label: `m-${id}`, at });
const failedEntry = (id: string, at = 1000): FailedEntry => ({ ...entry(id, at), failedAt: at + 5, code: "permission-denied" });

describe("journal key", () => {
  it("is the documented localStorage key", () => {
    expect(JOURNAL_KEY).toBe("5edma.journal");
  });
});

describe("parseJournal", () => {
  it("returns an empty journal for missing or empty storage", () => {
    expect(parseJournal(null)).toEqual(emptyJournal());
    expect(parseJournal(undefined)).toEqual(emptyJournal());
    expect(parseJournal("")).toEqual(emptyJournal());
  });

  it("survives corrupted storage", () => {
    for (const raw of ["{", "not json", "[]", "null", "42", '"x"', '{"v":2,"pending":[entry]}', '{"v":99}', '{"pending":[]}']) {
      expect(parseJournal(raw), raw).toEqual(emptyJournal());
    }
  });

  it("keeps the arrays when one of them has the wrong type", () => {
    const raw = JSON.stringify({ v: 1, pending: "oops", failed: [failedEntry("f1")] });
    const j = parseJournal(raw);
    expect(j.pending).toEqual([]);
    expect(j.failed).toHaveLength(1);
  });

  it("round-trips through serializeJournal", () => {
    const journal = { pending: [entry("a"), entry("b")], failed: [failedEntry("c")] };
    expect(parseJournal(serializeJournal(journal))).toEqual(journal);
  });

  it("drops malformed entries and keeps the good ones", () => {
    const raw = JSON.stringify({
      v: 1,
      pending: [
        entry("ok"),
        null,
        "str",
        { id: "", kind: "x", label: "", at: 1 },
        { id: "no-kind", label: "", at: 1 },
        { id: "bad-at", kind: "x", label: "", at: "yesterday" },
        { id: "neg-at", kind: "x", label: "", at: -5 },
        { id: "i".repeat(MAX_ID + 1), kind: "x", label: "", at: 1 },
      ],
      failed: [],
    });
    expect(parseJournal(raw).pending.map((e) => e.id)).toEqual(["ok"]);
  });

  it("fills a missing label, truncates a long one, and dedupes by id", () => {
    const raw = JSON.stringify({
      v: 1,
      pending: [
        { id: "a", kind: "x", at: 1 },
        { id: "b", kind: "x", label: "L".repeat(MAX_LABEL + 50), at: 1 },
        { id: "a", kind: "y", label: "dup", at: 2 },
      ],
      failed: [],
    });
    const { pending } = parseJournal(raw);
    expect(pending).toHaveLength(2);
    expect(pending[0]).toMatchObject({ id: "a", label: "", kind: "x" });
    expect(pending[1].label).toHaveLength(MAX_LABEL);
  });

  it("defaults failedAt to the entry time and code to an empty string", () => {
    const raw = JSON.stringify({ v: 1, pending: [], failed: [{ id: "f", kind: "x", label: "", at: 7 }] });
    expect(parseJournal(raw).failed[0]).toMatchObject({ failedAt: 7, code: "" });
  });

  it("keeps only the newest entries above the caps", () => {
    const pending = Array.from({ length: MAX_PENDING + 10 }, (_, i) => entry(`p${i}`));
    const failed = Array.from({ length: MAX_FAILED + 3 }, (_, i) => failedEntry(`f${i}`));
    const j = parseJournal(JSON.stringify({ v: 1, pending, failed }));
    expect(j.pending).toHaveLength(MAX_PENDING);
    expect(j.pending[0].id).toBe("p10");
    expect(j.failed).toHaveLength(MAX_FAILED);
    expect(j.failed[MAX_FAILED - 1].id).toBe(`f${MAX_FAILED + 2}`);
  });
});

describe("makeEntry", () => {
  it("uses the given id, trimmed, and the clock", () => {
    expect(makeEntry({ id: "  abc ", kind: "attendance", label: "x" }, 55, () => "gen")).toEqual({
      id: "abc",
      kind: "attendance",
      label: "x",
      at: 55,
    });
  });

  it("generates an id when missing or blank, and defaults the kind", () => {
    expect(makeEntry({ kind: "k", label: "" }, 1, () => "gen").id).toBe("gen");
    expect(makeEntry({ id: "   ", kind: "k", label: "" }, 1, () => "gen2").id).toBe("gen2");
    expect(makeEntry({ kind: "  ", label: "" }, 1, () => "g").kind).toBe("change");
  });

  it("truncates a long label", () => {
    expect(makeEntry({ kind: "k", label: "z".repeat(500) }, 1, () => "g").label).toHaveLength(MAX_LABEL);
  });
});

describe("applyDelta", () => {
  it("adds and removes pending entries without mutating the input", () => {
    const base = { pending: [entry("a"), entry("b")], failed: [] };
    const next = applyDelta(base, { removePending: ["a"], addPending: [entry("c")] });
    expect(next.pending.map((e) => e.id)).toEqual(["b", "c"]);
    expect(base.pending.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("replaces an entry that is added again under the same id", () => {
    const next = applyDelta({ pending: [entry("a", 1)], failed: [] }, { addPending: [entry("a", 9)] });
    expect(next.pending).toHaveLength(1);
    expect(next.pending[0].at).toBe(9);
  });

  it("moves a change from pending to failed in one delta", () => {
    const next = applyDelta(
      { pending: [entry("a"), entry("b")], failed: [] },
      { removePending: ["a"], addFailed: [failedEntry("a")] },
    );
    expect(next.pending.map((e) => e.id)).toEqual(["b"]);
    expect(next.failed.map((e) => e.id)).toEqual(["a"]);
  });

  it("removes a failed entry (discard) and ignores unknown ids", () => {
    const next = applyDelta({ pending: [], failed: [failedEntry("f1"), failedEntry("f2")] }, { removeFailed: ["f1", "zzz"] });
    expect(next.failed.map((e) => e.id)).toEqual(["f2"]);
  });

  it("applies the caps", () => {
    const many = Array.from({ length: MAX_PENDING }, (_, i) => entry(`p${i}`));
    const next = applyDelta({ pending: many, failed: [] }, { addPending: [entry("new")] });
    expect(next.pending).toHaveLength(MAX_PENDING);
    expect(next.pending[MAX_PENDING - 1].id).toBe("new");
    expect(next.pending[0].id).toBe("p1");
  });
});

describe("toFailed", () => {
  it("adds the failure time and a code cut to a safe length", () => {
    const f = toFailed(entry("a"), "x".repeat(200), 77);
    expect(f.failedAt).toBe(77);
    expect(f.code.length).toBeLessThanOrEqual(60);
    expect(f.id).toBe("a");
  });
});
