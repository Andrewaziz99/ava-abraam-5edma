import { sortByName } from "./names";

/** A current class member (only what the dashboard needs). */
export type DashboardMember = { id: string; name: string };

/** A saved session; `marks` maps memberId -> present (true) / absent (false). */
export type DashboardSession = { marks: Readonly<Record<string, boolean>> };

export type DashboardRow = {
  id: string;
  name: string;
  present: number;
  absent: number;
  /** Whole-number percentage (BR-06), or null when the member has no records (the UI shows "–"). */
  pct: number | null;
};

export type DashboardResult = {
  rows: DashboardRow[];
  /** Number of sessions matching the filter (REQ-025). 0 means the empty state. */
  sessionCount: number;
};

/** BR-06: present / (present + absent), rounded to a whole number; null if there are no records. */
export function percentage(present: number, absent: number): number | null {
  const total = present + absent;
  if (total === 0) return null;
  return Math.round((present / total) * 100);
}

/**
 * Orphan fix (ADR-002 section 3, TASK-016a): keeps only sessions whose `categoryId` is in the current category
 * list. A category deleted offline can leave sessions behind (the cascade only sees cached sessions); without
 * this filter they would be counted under "All categories" and in the session count. The input is not mutated.
 */
export function dropOrphanSessions<T extends { categoryId: string }>(
  sessions: readonly T[],
  categoryIds: readonly string[],
): T[] {
  const known = new Set(categoryIds);
  return sessions.filter((s) => known.has(s.categoryId));
}

/**
 * Dashboard aggregation (architecture section 4, REQ-024/025).
 * - One row per current member, sorted by name with the locale collator.
 * - Marks for IDs that are not current members are ignored (deleted members, defensive).
 * - Members with no marks in any session (e.g. added later) get pct = null, not 0 (BR-06).
 * - Non-boolean mark values are ignored.
 * Does not mutate its inputs.
 */
export function aggregate(
  members: readonly DashboardMember[],
  sessions: readonly DashboardSession[],
  locale: string,
): DashboardResult {
  const counts = new Map<string, { present: number; absent: number }>();
  for (const m of members) counts.set(m.id, { present: 0, absent: 0 });

  for (const session of sessions) {
    for (const [memberId, mark] of Object.entries(session.marks)) {
      const c = counts.get(memberId);
      if (!c) continue;
      if (mark === true) c.present += 1;
      else if (mark === false) c.absent += 1;
    }
  }

  const rows: DashboardRow[] = members.map((m) => {
    const c = counts.get(m.id) ?? { present: 0, absent: 0 };
    return { id: m.id, name: m.name, present: c.present, absent: c.absent, pct: percentage(c.present, c.absent) };
  });

  return { rows: sortByName(rows, locale), sessionCount: sessions.length };
}
