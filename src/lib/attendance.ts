// Pure attendance helpers (REQ-016..021, BR-04, BR-05, BR-07). No Firebase import, so this is unit-testable.
// The rules re-check the session ID format, the date and the marks map server-side.

export type Marks = Record<string, boolean>;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Session document ID: `{categoryId}_{date}` (rules: `sessionId == categoryId + '_' + date`). One doc per class x category x date (BR-04). */
export function sessionId(categoryId: string, date: string): string {
  return `${categoryId}_${date}`;
}

/** True for a real calendar date written `YYYY-MM-DD` (rejects 2026-02-30, 2026-13-01, "", etc.). */
export function isIsoDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

/** A date we may save: valid and not after `today` (BR-07). Both are `YYYY-MM-DD`, so string order is date order. */
export function isSelectableDate(value: string, today: string): boolean {
  return isIsoDate(value) && value <= today;
}

/**
 * The marks the screen starts with: one entry per current member.
 * A member missing from the saved session (added later, REQ-020) is absent. Marks of members
 * that no longer exist are dropped. Without a saved session everyone is absent (BR-05).
 */
export function initialMarks(memberIds: readonly string[], saved: Marks | null): Marks {
  const out: Marks = {};
  for (const id of memberIds) out[id] = saved?.[id] === true;
  return out;
}

/** The map to store: exactly one boolean per current member (nothing else). */
export function buildMarks(memberIds: readonly string[], marks: Marks): Marks {
  return initialMarks(memberIds, marks);
}

/** Number of present members among `memberIds`. */
export function countPresent(memberIds: readonly string[], marks: Marks): number {
  let n = 0;
  for (const id of memberIds) if (marks[id] === true) n += 1;
  return n;
}

/** True when any current member's mark differs from the baseline (saved value, or absent). */
export function isDirty(memberIds: readonly string[], marks: Marks, baseline: Marks): boolean {
  return memberIds.some((id) => (marks[id] === true) !== (baseline[id] === true));
}

/** Keeps only boolean values from untrusted stored data. Returns null when it is not an object. */
export function parseStoredMarks(value: unknown): Marks | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const out: Marks = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === "boolean") out[k] = v;
  }
  return out;
}
