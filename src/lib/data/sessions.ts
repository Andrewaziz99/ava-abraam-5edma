// Sessions data layer (architecture §3, REQ-016..021, BR-04, BR-05, BR-07). Client SDK only; the rules are the boundary.
// Path: classes/{classId}/sessions/{categoryId}_{date} with fields exactly
// { ownerUid, categoryId, date, marks, updatedAt }. Re-saving the same class x category x date overwrites one document.
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { isIsoDate, parseStoredMarks, sessionId, type Marks } from "../attendance";
import { CONFIG_MISSING_CODE } from "../errors";
import { getFirebase } from "../firebase";
import { isDocId } from "../names";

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
 * Saves the session with one `setDoc` (create or overwrite). `marks` must already hold one boolean per
 * current member (`buildMarks`). `updatedAt` is the server time, as the rules require (`== request.time`).
 * Offline: rejects with code `unavailable` (immediately when the browser is offline, or after SAVE_TIMEOUT_MS).
 * The queued write may still be applied later by the SDK; it carries the same marks the user saw.
 */
export async function saveSession(
  classId: string,
  uid: string,
  categoryId: string,
  date: string,
  marks: Marks,
): Promise<void> {
  requireIds(classId, categoryId, date);
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    invalid("Offline", "unavailable");
  }
  const ref = doc(requireDb(), "classes", classId, "sessions", sessionId(categoryId, date));
  const write = setDoc(ref, { ownerUid: uid, categoryId, date, marks, updatedAt: serverTimestamp() });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error("Save timed out"), { code: "unavailable" })), SAVE_TIMEOUT_MS);
  });
  try {
    await Promise.race([write, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
