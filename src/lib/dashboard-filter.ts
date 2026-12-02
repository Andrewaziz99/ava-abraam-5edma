// Pure dashboard filter helpers (REQ-022, REQ-023, US-012). No Firebase import, so this is unit-testable.
// Dates are `YYYY-MM-DD` strings, so string order is date order (architecture section 4).
import { isIsoDate } from "./attendance";

/** Category filter value meaning "no category filter". Not a valid document ID (it is never sent as one). */
export const ALL_CATEGORIES = "all";

export type DateRange = { from: string; to: string };

/**
 * Keeps only the selected categories that still exist (CR-001). Order of `selected` is preserved and
 * duplicates are dropped. An empty result means "all categories".
 */
export function effectiveSelection(selected: readonly string[], availableIds: readonly string[]): string[] {
  const available = new Set(availableIds);
  return [...new Set(selected)].filter((id) => available.has(id));
}

/** Toggles one category in the selection (returns a new array). */
export function toggleCategory(selected: readonly string[], id: string): string[] {
  return selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
}

/**
 * Sessions of the selected categories (CR-001). Empty selection = all categories (every session is kept).
 * The union is just the sessions whose `categoryId` is in the selection; the input is not mutated.
 */
export function filterByCategories<T extends { categoryId: string }>(
  sessions: readonly T[],
  selected: readonly string[],
): T[] {
  if (selected.length === 0) return [...sessions];
  const set = new Set(selected);
  return sessions.filter((s) => set.has(s.categoryId));
}

/** First day of the month of `today` (`YYYY-MM-DD`), e.g. 2026-12-02 -> 2026-12-01. */
export function firstOfMonth(today: string): string {
  return `${today.slice(0, 7)}-01`;
}

/** Default filter: 1st of the current month (Cairo) to today. */
export function defaultRange(today: string): DateRange {
  return { from: firstOfMonth(today), to: today };
}

/** "ok" when both dates are real and From <= To; "invalid" otherwise (the query is skipped). */
export function rangeStatus(from: string, to: string): "ok" | "invalid" {
  return isIsoDate(from) && isIsoDate(to) && from <= to ? "ok" : "invalid";
}
