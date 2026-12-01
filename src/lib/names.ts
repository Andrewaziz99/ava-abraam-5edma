// Pure helpers for user-entered names and sorting (architecture §2 "Sorting", REQ-006, REQ-007).
// No Firebase import, so this is unit-testable. Rules re-check the same limits server-side.

export const CLASS_NAME_MAX = 60;
/** Show the character counter from this length (design-spec SCR-002). */
export const CLASS_NAME_COUNTER_FROM = 50;

export type NameError = "err.name.required" | "err.name.max";

/** What we store: the name without leading/trailing whitespace. */
export function normalizeName(value: string): string {
  return value.trim();
}

/** Length in characters (code points), not UTF-16 units, so an emoji counts once. */
export function nameLength(value: string): number {
  return Array.from(value).length;
}

/** Validates the trimmed name: 1..max characters. Returns a message key or null. */
export function validateName(value: string, max: number): NameError | null {
  const length = nameLength(normalizeName(value));
  if (length === 0) return "err.name.required";
  if (length > max) return "err.name.max";
  return null;
}

/**
 * Locale-aware sort by `name` (REQ-007). Returns a new array. Ties keep their input order
 * (Array.prototype.sort is stable). `sensitivity: "base"` ignores case and accents.
 */
export function sortByName<T extends { name: string }>(items: readonly T[], locale: string): T[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  return [...items].sort((a, b) => collator.compare(a.name, b.name));
}

/**
 * Firestore auto-IDs are 20 alphanumeric characters and the rules require `^[A-Za-z0-9]{1,40}$`
 * for IDs we compose paths from. Checking it before a read turns a malformed URL into "not found".
 */
export function isDocId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9]{1,40}$/.test(value);
}
