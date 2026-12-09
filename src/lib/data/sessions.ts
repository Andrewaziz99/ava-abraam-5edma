// Sessions data layer (architecture §3, REQ-016..021, BR-04, BR-05, BR-07). Client SDK only; the rules are the boundary.
// Path: classes/{classId}/sessions/{categoryId}_{date} with fields exactly
// { ownerUid, categoryId, date, marks, updatedAt }. Re-saving the same class x category x date overwrites one document.
import { collection, doc, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { isIsoDate, parseStoredMarks, sessionId, type Marks } from "../attendance";
import type { DashboardSession } from "../dashboard";
import { CONFIG_MISSING_CODE } from "../errors";
import { getFirebase } from "../firebase";
import { isDocId } from "../names";
import { pickExistingSessions, sessionsByDateQuery } from "../read-helpers";
import { track } from "../sync";
import { changeMeta, planSessionSave } from "../write-plan";
import { readDoc, readDocs } from "./read";

/** A session as listed for the dashboard: its category (for client-side filtering) and marks. */
export type ListedSession = DashboardSession & { categoryId: string };

function requireDb() {
  const fb = getFirebase();
  if (!fb) throw Object.assign(new Error("Firebase is not configured"), { code: CONFIG_MISSING_CODE });
  return fb.db;
}

function invalid(message: string, code: string): never {
  throw Object.assign(new Error(message), { code });
}

function requireIds(classId: string, categoryId: string, date: string): void {
  if (!isDocId(classId)) invalid("Invalid class ID", "app/invalid-id");
  if (!isDocId(categoryId)) invalid("Invalid category ID", "app/invalid-id");
  if (!isIsoDate(date)) invalid("Invalid date", "app/invalid-date");
}

/**
 * The saved marks for class x category x date, or null when no session was saved yet.
 * Offline and the session is not in the device cache: throws NOT_ON_DEVICE_CODE ("not saved on this device").
 */
export async function getSessionMarks(classId: string, categoryId: string, date: string): Promise<Marks | null> {
  requireIds(classId, categoryId, date);
  const snap = await readDoc(doc(requireDb(), "classes", classId, "sessions", sessionId(categoryId, date)));
  if (!snap.exists()) return null;
  return parseStoredMarks(snap.data().marks) ?? {};
}

/**
 * Sessions of a class in [from, to] (inclusive, `YYYY-MM-DD`) (architecture section 4).
 * Equality on `ownerUid` (required by the list rule) + range on `date`; served by the composite index
 * (ownerUid, date). Category filtering (CR-001, multi-select) is done by the caller on the client using the
 * returned `categoryId`, so no extra index is needed. Returns only what the dashboard needs.
 */
export async function listSessions(
  classId: string,
  uid: string,
  from: string,
  to: string,
): Promise<ListedSession[]> {
  if (!isDocId(classId)) invalid("Invalid class ID", "app/invalid-id");
  if (!isIsoDate(from) || !isIsoDate(to) || from > to) invalid("Invalid date range", "app/invalid-date");

  const constraints = [where("ownerUid", "==", uid), where("date", ">=", from), where("date", "<=", to)];
  const snap = await readDocs(query(collection(requireDb(), "classes", classId, "sessions"), ...constraints));
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      categoryId: typeof data.categoryId === "string" ? data.categoryId : "",
      marks: parseStoredMarks(data.marks) ?? {},
    };
  });
}

/**
 * CR-002/CR-005 (TASK-016a): the saved session of each given category on `date` (the whole class's categories),
 * from ONE query: `ownerUid == uid` and `date == date` on the class's sessions (equality only, so the built-in
 * single-field indexes serve it and no composite index is needed; `ownerUid ==` is what the list rule requires).
 * Result maps categoryId -> saved marks, or null when that category has no session on the date.
 * Goes through `readDocs`: offline, a date that was never cached returns all-null (the cache returns an empty
 * result, not an error) instead of throwing, and a dead network costs at most about 4 s, not one wait per category.
 */
export async function getExistingSessions(
  classId: string,
  uid: string,
  categoryIds: readonly string[],
  date: string,
): Promise<Record<string, Marks | null>> {
  if (!isDocId(classId)) invalid("Invalid class ID", "app/invalid-id");
  if (!isIsoDate(date)) invalid("Invalid date", "app/invalid-date");
  for (const categoryId of categoryIds) if (!isDocId(categoryId)) invalid("Invalid category ID", "app/invalid-id");

  const shape = sessionsByDateQuery(classId, uid, date);
  const constraints = shape.where.map(([field, op, value]) => where(field, op, value));
  const snap = await readDocs(query(collection(requireDb(), ...shape.path), ...constraints));
  return pickExistingSessions(
    categoryIds,
    date,
    snap.docs.map((d) => ({ id: d.id, marks: d.data().marks })),
  );
}

export { MAX_BATCH_SESSIONS } from "../write-plan";

/**
 * CR-005, non-blocking (ADR-002 §2, TASK-016b): saves one session doc per entry of `sessions` (categoryId -> marks)
 * for `date`, in ONE atomic `writeBatch` (all or nothing, also once queued offline; each `set` creates or
 * overwrites). Each marks object must already hold one boolean per current member (`sessionsToWrite`).
 * `updatedAt` is the server time, as the rules require (`== request.time`).
 *
 * Returns as soon as the batch is queued: the local cache already holds the new marks. The commit promise is not
 * awaited; it is tracked as ONE logical change ("attendance", labelled with the date). A rejection (rules) rolls the
 * local view back and appears in the tracker's failed list; Retry repeats the same batch. Validation errors throw
 * before anything is written (code `app/invalid-id` / `app/invalid-date`).
 */
export function saveSessions(
  classId: string,
  uid: string,
  date: string,
  sessions: Readonly<Record<string, Marks>>,
): void {
  const plan = planSessionSave(classId, uid, date, sessions);
  const db = requireDb();
  const commit = () => {
    const batch = writeBatch(db);
    for (const w of plan) {
      batch.set(doc(db, "classes", classId, "sessions", w.id), { ...w.data, updatedAt: serverTimestamp() });
    }
    return batch.commit();
  };
  track(changeMeta("attendance", date), commit(), commit);
}
