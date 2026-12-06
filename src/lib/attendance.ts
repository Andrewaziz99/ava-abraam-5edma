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

/**
 * Earliest date the date fields accept (BUG-005). A hand-typed year passes through 0002, 0020, 0202 on the way to
 * 2026 in desktop Chrome/Edge; every one of those is a valid ISO date, so a lower bound is what separates a
 * finished date from a half-typed one. Also set as the inputs' `min`.
 */
export const MIN_DATE = "2020-01-01";

/** A finished, plausible date: a real `YYYY-MM-DD` on or after MIN_DATE (partial years like 0202 are rejected). */
export function isCompleteDate(value: string): boolean {
  return isIsoDate(value) && value >= MIN_DATE;
}

/** A date we may save: complete (see isCompleteDate) and not after `today` (BR-07). `YYYY-MM-DD` sorts as dates do. */
export function isSelectableDate(value: string, today: string): boolean {
  return isCompleteDate(value) && value <= today;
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

/** The attendance grid (CR-005): categoryId -> (memberId -> attended). */
export type Grid = Record<string, Marks>;

/**
 * The grid the screen starts with: one entry per category, each with one boolean per current member.
 * `saved` maps categoryId -> saved marks, or null / missing when that category has no session on the date
 * (all unchecked). Members added after saving are unchecked.
 */
export function buildGrid(
  memberIds: readonly string[],
  categoryIds: readonly string[],
  saved: Readonly<Record<string, Marks | null | undefined>>,
): Grid {
  const out: Grid = {};
  for (const c of categoryIds) out[c] = initialMarks(memberIds, saved[c] ?? null);
  return out;
}

/** A new grid with one cell flipped (the input is not mutated). Unknown category: a new row is created. */
export function toggleCell(grid: Grid, categoryId: string, memberId: string): Grid {
  const row = grid[categoryId] ?? {};
  return { ...grid, [categoryId]: { ...row, [memberId]: row[memberId] !== true } };
}

/** Number of checked cells among the given members and categories. */
export function countChecked(memberIds: readonly string[], categoryIds: readonly string[], grid: Grid): number {
  let n = 0;
  for (const c of categoryIds) n += countPresent(memberIds, grid[c] ?? {});
  return n;
}

/** True when any cell differs from the baseline (missing cells count as unchecked). */
export function isGridDirty(
  memberIds: readonly string[],
  categoryIds: readonly string[],
  grid: Grid,
  baseline: Grid,
): boolean {
  return categoryIds.some((c) => isDirty(memberIds, grid[c] ?? {}, baseline[c] ?? {}));
}

/**
 * The sessions a save must write: categoryId -> marks of ALL current members. A category is written when
 * at least one member is checked, or when a session already exists for the date (so unchecking everything
 * overwrites it). Categories with no checks and no saved session are skipped.
 */
export function sessionsToWrite(
  memberIds: readonly string[],
  categoryIds: readonly string[],
  grid: Grid,
  existing: Readonly<Record<string, Marks | null | undefined>>,
): Record<string, Marks> {
  const out: Record<string, Marks> = {};
  for (const c of categoryIds) {
    const marks = buildMarks(memberIds, grid[c] ?? {});
    if (existing[c] != null || countPresent(memberIds, marks) > 0) out[c] = marks;
  }
  return out;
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
