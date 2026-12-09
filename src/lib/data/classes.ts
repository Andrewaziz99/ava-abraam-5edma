// Classes data layer (architecture §3). Client SDK only; Firestore rules are the security boundary.
// Errors are thrown as Firebase errors; map them with `dataErrorKey` from ../errors.
import {
  collection,
  doc,
  getDocFromCache,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { CONFIG_MISSING_CODE } from "../errors";
import { getFirebase } from "../firebase";
import { CLASS_NAME_MAX, isDocId, normalizeName, validateName } from "../names";
import { track } from "../sync";
import { changeMeta } from "../write-plan";
import { readDoc, readDocs } from "./read";

export type ClassItem = { id: string; name: string };

function requireDb() {
  const fb = getFirebase();
  if (!fb) throw Object.assign(new Error("Firebase is not configured"), { code: CONFIG_MISSING_CODE });
  return fb.db;
}

/**
 * Ids of classes created in this page session whose write has not been acknowledged yet. The server cannot
 * read such a class (rules: `permission-denied` until the create lands), so `getClass` answers them from the
 * local cache, which already holds the new document.
 */
const unconfirmedClasses = new Set<string>();

/**
 * Creates a class owned by `uid` and returns its (client-generated) ID at once. The name is trimmed and validated
 * (1..60). The write is queued and tracked (ADR-002 §2), never awaited: offline it only completes on reconnect.
 */
export function createClass(uid: string, name: string): string {
  const trimmed = normalizeName(name);
  if (validateName(trimmed, CLASS_NAME_MAX) !== null) {
    throw Object.assign(new Error("Invalid class name"), { code: "app/invalid-name" });
  }
  const ref = doc(collection(requireDb(), "classes"));
  const write = () => setDoc(ref, { name: trimmed, ownerUid: uid, createdAt: serverTimestamp() });
  const started = write();
  unconfirmedClasses.add(ref.id);
  const forget = () => {
    unconfirmedClasses.delete(ref.id);
  };
  started.then(forget, forget);
  track(changeMeta("class.create", trimmed), started, write);
  return ref.id;
}

/** The caller's classes. The `ownerUid` filter is required by the rules (list needs it). Unsorted. */
export async function listClasses(uid: string): Promise<ClassItem[]> {
  const snap = await readDocs(query(collection(requireDb(), "classes"), where("ownerUid", "==", uid)));
  return snap.docs.map((d) => ({ id: d.id, name: String(d.data().name ?? "") }));
}

/**
 * One class, or null when it does not exist or the ID is malformed.
 * A class that is missing or owned by someone else both end in `permission-denied` (rules),
 * which callers show as "Class not found" (US-005).
 * Offline (or no answer from the server) and the class is not in the device cache: throws an error with
 * code NOT_ON_DEVICE_CODE, which `dataErrorKey` maps to "not saved on this device" (TASK-016a).
 */
export async function getClass(classId: string): Promise<ClassItem | null> {
  if (!isDocId(classId)) return null;
  const ref = doc(requireDb(), "classes", classId);
  if (unconfirmedClasses.has(classId)) {
    try {
      const local = await getDocFromCache(ref);
      if (local.exists()) return { id: local.id, name: String(local.data().name ?? "") };
    } catch {
      // not in the cache (yet): fall through to the normal read
    }
  }
  const snap = await readDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, name: String(snap.data().name ?? "") };
}
