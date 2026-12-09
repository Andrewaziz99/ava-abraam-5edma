// Journal of unacknowledged logical changes (ADR-002 §2, REQ-039/042). Pure: no browser API, no React.
// Stored as one JSON value in localStorage (`5edma.journal`) so the status can show "N changes waiting" after a
// reload. It is only an indicator: the Firestore SDK owns the real write queue.

export const JOURNAL_KEY = "5edma.journal";
export const JOURNAL_VERSION = 1;

/** Caps keep the stored value small even if something goes wrong; the newest entries win. */
export const MAX_PENDING = 500;
export const MAX_FAILED = 50;
export const MAX_ID = 100;
export const MAX_KIND = 40;
export const MAX_LABEL = 80;
export const MAX_CODE = 60;

export type ChangeMeta = {
  /** Logical change id. Omit to get a generated one. The same id twice is one entry. */
  id?: string;
  /** Free string, e.g. "attendance", "member.add". */
  kind: string;
  /** Short, already localized text shown in the failed-changes list (e.g. the member name). */
  label: string;
};

export type JournalEntry = { id: string; kind: string; label: string; at: number };
export type FailedEntry = JournalEntry & { failedAt: number; code: string };
export type Journal = { pending: JournalEntry[]; failed: FailedEntry[] };

/** Changes to apply to a stored journal. Applied in this order: removePending, addPending, removeFailed, addFailed. */
export type JournalDelta = {
  removePending?: readonly string[];
  addPending?: readonly JournalEntry[];
  removeFailed?: readonly string[];
  addFailed?: readonly FailedEntry[];
};

export function emptyJournal(): Journal {
  return { pending: [], failed: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cut(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value;
}

function isTime(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/** Builds a clean entry from caller input. `genId` is used when `meta.id` is missing or empty. */
export function makeEntry(meta: ChangeMeta, at: number, genId: () => string): JournalEntry {
  const rawId = typeof meta.id === "string" ? meta.id.trim() : "";
  const kind = typeof meta.kind === "string" ? meta.kind.trim() : "";
  return {
    id: cut(rawId || genId(), MAX_ID),
    kind: cut(kind || "change", MAX_KIND),
    label: cut(typeof meta.label === "string" ? meta.label : "", MAX_LABEL),
    at,
  };
}

function parseEntry(value: unknown): JournalEntry | null {
  if (!isRecord(value)) return null;
  const { id, kind, label, at } = value;
  if (typeof id !== "string" || id === "" || id.length > MAX_ID) return null;
  if (typeof kind !== "string" || kind === "") return null;
  if (!isTime(at)) return null;
  return {
    id,
    kind: cut(kind, MAX_KIND),
    label: typeof label === "string" ? cut(label, MAX_LABEL) : "",
    at,
  };
}

function parseFailed(value: unknown): FailedEntry | null {
  const base = parseEntry(value);
  if (!base || !isRecord(value)) return null;
  const { failedAt, code } = value;
  return {
    ...base,
    failedAt: isTime(failedAt) ? failedAt : base.at,
    code: typeof code === "string" ? cut(code, MAX_CODE) : "",
  };
}

/** Keeps the first entry for each id, drops nulls, keeps at most `max` of the newest. */
function clean<T extends { id: string }>(items: readonly (T | null)[], max: number): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out.length > max ? out.slice(out.length - max) : out;
}

/** Parses the stored value. Anything unexpected (null, broken JSON, wrong shape or version) gives an empty journal. */
export function parseJournal(raw: string | null | undefined): Journal {
  if (typeof raw !== "string" || raw === "") return emptyJournal();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return emptyJournal();
  }
  if (!isRecord(data) || data.v !== JOURNAL_VERSION) return emptyJournal();
  const pending = Array.isArray(data.pending) ? data.pending.map(parseEntry) : [];
  const failed = Array.isArray(data.failed) ? data.failed.map(parseFailed) : [];
  return { pending: clean(pending, MAX_PENDING), failed: clean(failed, MAX_FAILED) };
}

export function serializeJournal(journal: Journal): string {
  return JSON.stringify({ v: JOURNAL_VERSION, pending: journal.pending, failed: journal.failed });
}

/** Returns a new journal with the delta applied. An added id replaces an existing entry with the same id. */
export function applyDelta(journal: Journal, delta: JournalDelta): Journal {
  const dropPending = new Set(delta.removePending ?? []);
  const addPending = delta.addPending ?? [];
  const addPendingIds = new Set(addPending.map((e) => e.id));
  const pending = [
    ...journal.pending.filter((e) => !dropPending.has(e.id) && !addPendingIds.has(e.id)),
    ...addPending,
  ];

  const dropFailed = new Set(delta.removeFailed ?? []);
  const addFailed = delta.addFailed ?? [];
  const addFailedIds = new Set(addFailed.map((e) => e.id));
  const failed = [
    ...journal.failed.filter((e) => !dropFailed.has(e.id) && !addFailedIds.has(e.id)),
    ...addFailed,
  ];

  return { pending: clean(pending, MAX_PENDING), failed: clean(failed, MAX_FAILED) };
}

/** Turns a rejected write into a failed entry. `error` is whatever the promise rejected with. */
export function toFailed(entry: JournalEntry, code: string, failedAt: number): FailedEntry {
  return { ...entry, failedAt, code: cut(code, MAX_CODE) };
}
