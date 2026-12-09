import { describe, expect, it } from "vitest";
import type { FailedEntry, JournalEntry } from "../../src/lib/sync/journal";
import { deriveStatus } from "../../src/lib/sync/status";
import {
  MAX_ROWS,
  entryLabel,
  formatChangeTime,
  groupChanges,
  showIosHint,
  stripModel,
} from "../../src/lib/sync-view";

const entry = (id: string, at: number, label = id): JournalEntry => ({ id, kind: "member.add", label, at });
const failedEntry = (id: string, at: number, failedAt: number): FailedEntry => ({
  ...entry(id, at),
  failedAt,
  code: "permission-denied",
});

describe("stripModel", () => {
  it("online is quiet and not actionable", () => {
    const m = stripModel("online", 0, 0);
    expect(m).toMatchObject({ icon: "online", labelKey: "sync.strip.online", tone: "quiet", actionable: false, live: "status" });
  });

  it("offline without pending changes", () => {
    const m = stripModel("offline", 0, 0);
    expect(m).toMatchObject({ icon: "offline", labelKey: "sync.strip.offline", actionable: true });
  });

  it("offline with pending changes shows the count", () => {
    const m = stripModel("offline", 3, 0);
    expect(m).toMatchObject({ labelKey: "sync.strip.offlinePending", values: { count: 3 } });
  });

  it("pending carries N", () => {
    const m = stripModel("pending", 2, 0);
    expect(m).toMatchObject({ icon: "pending", labelKey: "sync.strip.pending", values: { count: 2 }, actionable: true });
  });

  it("synced is a brief, non-actionable confirmation", () => {
    const m = stripModel("synced", 0, 0);
    expect(m).toMatchObject({ icon: "synced", labelKey: "sync.strip.synced", tone: "success", actionable: false });
  });

  it("error uses the alert channel and the failed count", () => {
    const m = stripModel("error", 5, 2);
    expect(m).toMatchObject({ icon: "error", labelKey: "sync.strip.error", values: { count: 2 }, tone: "danger", live: "alert", actionable: true });
  });

  it("only errors use role=alert", () => {
    for (const s of ["online", "offline", "pending", "synced"] as const) {
      expect(stripModel(s, 1, 0).live).toBe("status");
    }
  });

  it("matches deriveStatus priorities end to end", () => {
    const status = deriveStatus({ online: false, pending: 2, failed: 1, flash: false });
    expect(stripModel(status, 2, 1).icon).toBe("error");
  });
});

describe("showIosHint", () => {
  it("only on iOS that is not standalone", () => {
    expect(showIosHint(true, false)).toBe(true);
    expect(showIosHint(true, true)).toBe(false);
    expect(showIosHint(false, false)).toBe(false);
    expect(showIosHint(false, true)).toBe(false);
  });
});

describe("formatChangeTime", () => {
  it("formats in Cairo time, DD/MM/YYYY HH:mm, Western digits", () => {
    expect(formatChangeTime(Date.UTC(2026, 11, 10, 10, 5))).toBe("10/12/2026 12:05");
  });

  it("rolls the date over at Cairo midnight and uses 00 not 24", () => {
    expect(formatChangeTime(Date.UTC(2026, 11, 10, 22, 30))).toBe("11/12/2026 00:30");
  });

  it("returns an empty string for bad input", () => {
    expect(formatChangeTime(Number.NaN)).toBe("");
    expect(formatChangeTime(-1)).toBe("");
  });
});

describe("groupChanges", () => {
  it("sorts pending oldest first and failed newest first, with times", () => {
    const g = groupChanges(
      [entry("b", 2000), entry("a", 1000)],
      [failedEntry("x", 1000, 5000), failedEntry("y", 1000, 9000)],
    );
    expect(g.pending.map((r) => r.entry.id)).toEqual(["a", "b"]);
    expect(g.failed.map((r) => r.entry.id)).toEqual(["y", "x"]);
    expect(g.pending[0].time).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
    expect(g.pendingHidden).toBe(0);
    expect(g.failedHidden).toBe(0);
  });

  it("caps each list and reports the hidden count", () => {
    const many = Array.from({ length: MAX_ROWS + 5 }, (_, i) => entry(`p${i}`, i));
    const g = groupChanges(many, []);
    expect(g.pending).toHaveLength(MAX_ROWS);
    expect(g.pendingHidden).toBe(5);
  });

  it("does not mutate its inputs", () => {
    const pending = [entry("b", 2), entry("a", 1)];
    groupChanges(pending, []);
    expect(pending.map((e) => e.id)).toEqual(["b", "a"]);
  });
});

describe("entryLabel", () => {
  it("returns null for a blank label", () => {
    expect(entryLabel({ label: "   " })).toBeNull();
    expect(entryLabel({ label: "" })).toBeNull();
  });
  it("trims a real label", () => {
    expect(entryLabel({ label: " Mina " })).toBe("Mina");
  });
});
