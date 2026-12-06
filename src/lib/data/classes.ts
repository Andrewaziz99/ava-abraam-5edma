// Classes data layer (architecture §3). Client SDK only; Firestore rules are the security boundary.
// Errors are thrown as Firebase errors; map them with `dataErrorKey` from ../errors.
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, where } from "firebase/firestore";
import { CONFIG_MISSING_CODE } from "../errors";
import { getFirebase } from "../firebase";
import { CLASS_NAME_MAX, isDocId, normalizeName, validateName } from "../names";
import { withWriteTimeout } from "../write-timeout";

export type ClassItem = { id: string; name: string };

function requireDb() {
  const fb = getFirebase();
  if (!fb) throw Object.assign(new Error("Firebase is not configured"), { code: CONFIG_MISSING_CODE });
  return fb.db;
}

/** Creates a class owned by `uid` and returns its ID. The name is trimmed and validated (1..60). */
export async function createClass(uid: string, name: string): Promise<string> {
  const trimmed = normalizeName(name);
  if (validateName(trimmed, CLASS_NAME_MAX) !== null) {
    throw Object.assign(new Error("Invalid class name"), { code: "app/invalid-name" });
  }
  // BUG-002 (temporary, replaced by the v0.2 offline work): fail fast offline, give up after a timeout.
  const ref = await withWriteTimeout(() =>
    addDoc(collection(requireDb(), "classes"), {
      name: trimmed,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    }),
  );
  return ref.id;
}

/** The caller's classes. The `ownerUid` filter is required by the rules (list needs it). Unsorted. */
export async function listClasses(uid: string): Promise<ClassItem[]> {
  const snap = await getDocs(query(collection(requireDb(), "classes"), where("ownerUid", "==", uid)));
  return snap.docs.map((d) => ({ id: d.id, name: String(d.data().name ?? "") }));
}

/**
 * One class, or null when it does not exist or the ID is malformed.
 * A class that is missing or owned by someone else both end in `permission-denied` (rules),
 * which callers show as "Class not found" (US-005).
 */
export async function getClass(classId: string): Promise<ClassItem | null> {
  if (!isDocId(classId)) return null;
  const snap = await getDoc(doc(requireDb(), "classes", classId));
  if (!snap.exists()) return null;
  return { id: snap.id, name: String(snap.data().name ?? "") };
}
