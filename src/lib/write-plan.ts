// Pure pieces of the non-blocking write path (ADR-002 §2, TASK-016b). No Firebase, no React: unit-testable.
// The data layer builds a write, hands its un-awaited promise to `track(meta, promise, retry)` and returns.
// This file holds what can be decided without Firestore: the change meta, the attendance save plan, which
// sessions a member delete must touch, and a list comparison used by pages that refetch.
import { isIsoDate, sessionId, type Marks } from "./attendance";
import { isDocId } from "./names";
import { MAX_LABEL, type ChangeMeta } from "./sync/journal";

/** The `kind` values written to the sync journal (one per logical change). */
export type ChangeKind =
  | "class.create"
  | "member.add"
  | "member.rename"
  | "member.delete"
  | "category.add"
  | "category.rename"
  | "category.delete"
  | "attendance";

/** Firestore allows 500 writes per batch; one session per selected category stays far below that. */
export const MAX_BATCH_SESSIONS = 500;

/**
 * The journal meta for one logical change. `label` is a short text for the failed-changes list (the member or
 * category name, the class name, or the attendance date). Whitespace is collapsed and the text cut to the journal's
 * limit. No `id`: the tracker generates one, so two quick renames of the same item are two entries.
 */
export function changeMeta(kind: ChangeKind, label: string): ChangeMeta {
  const clean = label.replace(/\s+/g, " ").trim();
  const chars = Array.from(clean);
  return { kind, label: chars.length > MAX_LABEL ? chars.slice(0, MAX_LABEL).join("") : clean };
}

/** An error with a `code`, thrown before anything is written (validation); `dataErrorKey` maps it. */
export function invalidInput(message: string, code: string): never {
  throw Object.assign(new Error(message), { code });
}

export type SessionWrite = {
  /** Document id `{categoryId}_{date}`. */
  id: string;
  /** Everything except `updatedAt` (the server timestamp is added when the batch is built). */
  data: { ownerUid: string; categoryId: string; date: string; marks: Marks };
};

/**
 * CR-005 save plan: one session document per entry of `sessions` (categoryId -> marks), in the given order,
 * all written in ONE atomic batch. Throws (code `app/invalid-id` / `app/invalid-date`) for an empty or oversized
 * plan, a malformed class or category id, or a bad date; nothing is written in that case.
 */
export function planSessionSave(
  classId: string,
  uid: string,
  date: string,
  sessions: Readonly<Record<string, Marks>>,
): SessionWrite[] {
  const categoryIds = Object.keys(sessions);
  if (categoryIds.length === 0) invalidInput("Nothing to save", "app/invalid-id");
  if (categoryIds.length > MAX_BATCH_SESSIONS) invalidInput("Too many categories", "app/invalid-id");
  if (!isDocId(classId)) invalidInput("Invalid class ID", "app/invalid-id");
  if (!isIsoDate(date)) invalidInput("Invalid date", "app/invalid-date");
  return categoryIds.map((categoryId) => {
    if (!isDocId(categoryId)) invalidInput("Invalid category ID", "app/invalid-id");
    return { id: sessionId(categoryId, date), data: { ownerUid: uid, categoryId, date, marks: sessions[categoryId] } };
  });
}

/** True when `marks` (untrusted stored data) is an object that has an entry for `memberId`, true or false. */
export function hasMarkFor(marks: unknown, memberId: string): boolean {
  return typeof marks === "object" && marks !== null && Object.prototype.hasOwnProperty.call(marks, memberId);
}

/** The items (sessions) whose marks hold an entry for the member: the ones a member delete must rewrite. */
export function withMarkFor<T extends { marks: unknown }>(items: readonly T[], memberId: string): T[] {
  return items.filter((item) => hasMarkFor(item.marks, memberId));
}

/** True when both lists hold the same ids and names in the same order (a refetch that changed nothing). */
export function sameItems(
  a: readonly { id: string; name: string }[],
  b: readonly { id: string; name: string }[],
): boolean {
  return a.length === b.length && a.every((item, i) => item.id === b[i].id && item.name === b[i].name);
}
