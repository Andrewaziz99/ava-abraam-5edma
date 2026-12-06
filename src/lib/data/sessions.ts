// Sessions data layer (architecture §3, REQ-016..021, BR-04, BR-05, BR-07). Client SDK only; the rules are the boundary.
// Path: classes/{classId}/sessions/{categoryId}_{date} with fields exactly
// { ownerUid, categoryId, date, marks, updatedAt }. Re-saving the same class x category x date overwrites one document.
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  waitForPendingWrites,
  where,
  writeBatch,
} from "firebase/firestore";
import { isIsoDate, parseStoredMarks, sessionId, type Marks } from "../attendance";
import type { DashboardSession } from "../dashboard";
import { CONFIG_MISSING_CODE, SAVE_UNCONFIRMED_CODE } from "../errors";
import { getFirebase } from "../firebase";
import { isDocId } from "../names";

/** A session as listed for the dashboard: its category (for client-side filtering) and marks. */
export type ListedSession = DashboardSession & { categoryId: string };

/** A write that gets no answer (offline) is treated as failed after this long, so the UI can keep the marks and retry. */
export const SAVE_TIMEOUT_MS = 15_000;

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

/** The saved marks for class x category x date, or null when no session was saved yet. */
export async function getSessionMarks(classId: string, categoryId: string, date: string): Promise<Marks | null> {
  requireIds(classId, categoryId, date);
  const snap = await getDoc(doc(requireDb(), "classes", classId, "sessions", sessionId(categoryId, date)));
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
  const snap = await getDocs(query(collection(requireDb(), "classes", classId, "sessions"), ...constraints));
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      categoryId: typeof data.categoryId === "string" ? data.categoryId : "",
      marks: parseStoredMarks(data.marks) ?? {},
    };
  });
}

/**
 * CR-002/CR-005: the saved session of each given category on `date` (the whole class's categories).
 * Fetches each session with `getDoc` in parallel. Result maps categoryId -> saved marks, or null when
 * that session does not exist yet.
 */
export async function getExistingSessions(
  classId: string,
  categoryIds: readonly string[],
  date: string,
): Promise<Record<string, Marks | null>> {
  const ids = [...new Set(categoryIds)];
  const entries = await Promise.all(
    ids.map(async (categoryId) => [categoryId, await getSessionMarks(classId, categoryId, date)] as const),
  );
  return Object.fromEntries(entries);
}

/** Firestore allows 500 writes per batch; one session per selected category stays far below that. */
export const MAX_BATCH_SESSIONS = 500;

/**
 * CR-005: saves one session doc per entry of `sessions` (categoryId -> marks) for `date`, in one atomic
 * `writeBatch` (all or nothing; each `set` creates or overwrites). Each marks object must already hold one
 * boolean per current member (`sessionsToWrite`). `updatedAt` is the server time, as the rules require
 * (`== request.time`).
 * Offline: rejects with code `unavailable` immediately (nothing was queued). No answer after SAVE_TIMEOUT_MS:
 * rejects with SAVE_UNCONFIRMED_CODE; the queued batch may still be applied later by the SDK, so callers
 * must not claim "not saved" and should call `confirmPendingSave`.
 */
export async function saveSessions(
  classId: string,
  uid: string,
  date: string,
  sessions: Readonly<Record<string, Marks>>,
): Promise<void> {
  const ids = Object.keys(sessions);
  if (ids.length === 0) invalid("Nothing to save", "app/invalid-id");
  if (ids.length > MAX_BATCH_SESSIONS) invalid("Too many categories", "app/invalid-id");
  for (const categoryId of ids) requireIds(classId, categoryId, date);
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    invalid("Offline", "unavailable");
  }
  const db = requireDb();
  const batch = writeBatch(db);
  for (const [categoryId, marks] of Object.entries(sessions)) {
    const ref = doc(db, "classes", classId, "sessions", sessionId(categoryId, date));
    batch.set(ref, { ownerUid: uid, categoryId, date, marks, updatedAt: serverTimestamp() });
  }
  const write = batch.commit();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    // BUG-004: a timeout is NOT proof that nothing was written, so it gets its own code.
    timer = setTimeout(
      () => reject(Object.assign(new Error("Save not confirmed"), { code: SAVE_UNCONFIRMED_CODE })),
      SAVE_TIMEOUT_MS,
    );
  });
  try {
    await Promise.race([write, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * BUG-004: after `saveSessions` rejected with SAVE_UNCONFIRMED_CODE. Waits until the SDK has delivered (or
 * dropped) every queued write, then re-reads the saved sessions of the date, so the caller learns what is
 * really stored. Stays pending while the connection is down.
 */
export async function confirmPendingSave(
  classId: string,
  categoryIds: readonly string[],
  date: string,
): Promise<Record<string, Marks | null>> {
  await waitForPendingWrites(requireDb());
  return getExistingSessions(classId, categoryIds, date);
}
