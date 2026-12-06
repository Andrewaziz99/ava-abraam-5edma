// Members data layer (architecture §3, REQ-009..012, BR-08, BR-10). Client SDK only; the rules are the boundary.
// Path: classes/{classId}/members/{memberId} with fields exactly { name, ownerUid, createdAt }.
// Errors are thrown as Firebase errors; map them with `dataErrorKey` from ../errors.
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { chunk } from "../batch";
import { CONFIG_MISSING_CODE } from "../errors";
import { getFirebase } from "../firebase";
import { MEMBER_NAME_MAX, isDocId, normalizeName, validateName } from "../names";
import { withWriteTimeout } from "../write-timeout";

export type MemberItem = { id: string; name: string };

function requireDb() {
  const fb = getFirebase();
  if (!fb) throw Object.assign(new Error("Firebase is not configured"), { code: CONFIG_MISSING_CODE });
  return fb.db;
}

function invalid(message: string, code: string): never {
  throw Object.assign(new Error(message), { code });
}

function requireClassId(classId: string): void {
  if (!isDocId(classId)) invalid("Invalid class ID", "app/invalid-id");
}

function requireName(name: string): string {
  const trimmed = normalizeName(name);
  if (validateName(trimmed, MEMBER_NAME_MAX) !== null) invalid("Invalid member name", "app/invalid-name");
  return trimmed;
}

/** The class's members. The `ownerUid` filter is required by the rules (list needs it). Unsorted. */
export async function listMembers(classId: string, uid: string): Promise<MemberItem[]> {
  requireClassId(classId);
  const snap = await getDocs(
    query(collection(requireDb(), "classes", classId, "members"), where("ownerUid", "==", uid)),
  );
  return snap.docs.map((d) => ({ id: d.id, name: String(d.data().name ?? "") }));
}

/** Adds a member (trimmed, 1..80). Duplicate names are allowed (BR-10). Returns the stored member. */
export async function addMember(classId: string, uid: string, name: string): Promise<MemberItem> {
  requireClassId(classId);
  const trimmed = requireName(name);
  // BUG-002 (temporary, replaced by the v0.2 offline work): fail fast offline, give up after a timeout.
  const ref = await withWriteTimeout(() =>
    addDoc(collection(requireDb(), "classes", classId, "members"), {
      name: trimmed,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    }),
  );
  return { id: ref.id, name: trimmed };
}

/** Renames a member. Only `name` changes (the rules deny anything else). Returns the stored name. */
export async function renameMember(classId: string, memberId: string, name: string): Promise<string> {
  requireClassId(classId);
  if (!isDocId(memberId)) invalid("Invalid member ID", "app/invalid-id");
  const trimmed = requireName(name);
  await withWriteTimeout(() => updateDoc(doc(requireDb(), "classes", classId, "members", memberId), { name: trimmed }));
  return trimmed;
}

/**
 * Delete cascade (architecture §3, REQ-012, BR-08):
 *  1. Load the class's sessions (`ownerUid == uid`).
 *  2. For each session that has a mark for this member, remove `marks.<memberId>` and bump `updatedAt`,
 *     in `writeBatch` chunks of at most 450.
 *  3. Delete the member last. If a run fails partway it is safe to retry: sessions without the
 *     mark are skipped and the member still exists.
 */
export async function deleteMember(classId: string, uid: string, memberId: string): Promise<void> {
  requireClassId(classId);
  if (!isDocId(memberId)) invalid("Invalid member ID", "app/invalid-id");
  const db = requireDb();

  const sessions = await getDocs(
    query(collection(db, "classes", classId, "sessions"), where("ownerUid", "==", uid)),
  );
  const affected = sessions.docs.filter((d) => {
    const marks: unknown = d.data().marks;
    return typeof marks === "object" && marks !== null && Object.prototype.hasOwnProperty.call(marks, memberId);
  });

  for (const group of chunk(affected)) {
    const batch = writeBatch(db);
    for (const s of group) {
      batch.update(s.ref, { [`marks.${memberId}`]: deleteField(), updatedAt: serverTimestamp() });
    }
    await withWriteTimeout(() => batch.commit());
  }

  await withWriteTimeout(() => deleteDoc(doc(db, "classes", classId, "members", memberId)));
}
