// Members data layer (architecture §3, REQ-009..012, BR-08, BR-10). Client SDK only; the rules are the boundary.
// Path: classes/{classId}/members/{memberId} with fields exactly { name, ownerUid, createdAt }.
// Errors are thrown as Firebase errors; map them with `dataErrorKey` from ../errors.
// Writes are NOT awaited (ADR-002 §2, TASK-016b): the SDK applies them to the local cache at once, the promise is
// handed to the sync tracker, and the function returns. A rejection (rules) shows up in the tracker's failed list.
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore,
} from "firebase/firestore";
import { chunk } from "../batch";
import { CONFIG_MISSING_CODE } from "../errors";
import { getFirebase } from "../firebase";
import { MEMBER_NAME_MAX, isDocId, normalizeName, validateName } from "../names";
import { track } from "../sync";
import { changeMeta, invalidInput, withMarkFor } from "../write-plan";
import { readDocs } from "./read";

export type MemberItem = { id: string; name: string };

function requireDb() {
  const fb = getFirebase();
  if (!fb) throw Object.assign(new Error("Firebase is not configured"), { code: CONFIG_MISSING_CODE });
  return fb.db;
}

function requireClassId(classId: string): void {
  if (!isDocId(classId)) invalidInput("Invalid class ID", "app/invalid-id");
}

function requireName(name: string): string {
  const trimmed = normalizeName(name);
  if (validateName(trimmed, MEMBER_NAME_MAX) !== null) invalidInput("Invalid member name", "app/invalid-name");
  return trimmed;
}

/** The class's members. The `ownerUid` filter is required by the rules (list needs it). Unsorted. */
export async function listMembers(classId: string, uid: string): Promise<MemberItem[]> {
  requireClassId(classId);
  const snap = await readDocs(
    query(collection(requireDb(), "classes", classId, "members"), where("ownerUid", "==", uid)),
  );
  return snap.docs.map((d) => ({ id: d.id, name: String(d.data().name ?? "") }));
}

/**
 * Adds a member (trimmed, 1..80) and returns it at once with a client-generated id. Duplicate names are allowed
 * (BR-10). The write is queued and tracked, not awaited.
 */
export function addMember(classId: string, uid: string, name: string): MemberItem {
  requireClassId(classId);
  const trimmed = requireName(name);
  const ref = doc(collection(requireDb(), "classes", classId, "members"));
  const write = () => setDoc(ref, { name: trimmed, ownerUid: uid, createdAt: serverTimestamp() });
  track(changeMeta("member.add", trimmed), write(), write);
  return { id: ref.id, name: trimmed };
}

/** Renames a member. Only `name` changes (the rules deny anything else). Returns the stored name; the write is tracked, not awaited. */
export function renameMember(classId: string, memberId: string, name: string): string {
  requireClassId(classId);
  if (!isDocId(memberId)) invalidInput("Invalid member ID", "app/invalid-id");
  const trimmed = requireName(name);
  const ref = doc(requireDb(), "classes", classId, "members", memberId);
  const write = () => updateDoc(ref, { name: trimmed });
  track(changeMeta("member.rename", trimmed), write(), write);
  return trimmed;
}

/** The sessions of the class that hold a mark for the member (from the cache when offline). */
async function sessionsWithMember(
  db: Firestore,
  classId: string,
  uid: string,
  memberId: string,
): Promise<DocumentReference[]> {
  const sessions = await readDocs(
    query(collection(db, "classes", classId, "sessions"), where("ownerUid", "==", uid)),
  );
  return withMarkFor(
    sessions.docs.map((d) => ({ ref: d.ref, marks: d.data().marks })),
    memberId,
  ).map((s) => s.ref);
}

/**
 * Starts every write of the cascade WITHOUT waiting between them, so the SDK queues them in this order:
 * the session batches (each at most BATCH_LIMIT writes), then the member. Resolves when all were acknowledged.
 */
function commitMemberDelete(
  db: Firestore,
  classId: string,
  memberId: string,
  sessionRefs: readonly DocumentReference[],
): Promise<unknown> {
  const writes: Promise<unknown>[] = [];
  for (const group of chunk(sessionRefs)) {
    const batch = writeBatch(db);
    for (const ref of group) {
      batch.update(ref, { [`marks.${memberId}`]: deleteField(), updatedAt: serverTimestamp() });
    }
    writes.push(batch.commit());
  }
  writes.push(deleteDoc(doc(db, "classes", classId, "members", memberId)));
  return Promise.all(writes);
}

/**
 * Delete cascade (architecture §3, REQ-012, BR-08), non-blocking:
 *  1. Read the class's sessions (`ownerUid == uid`); offline this sees only the CACHED sessions (ADR-002 §3:
 *     older sessions may keep an orphan mark, which `aggregate` ignores).
 *  2. For each session that has a mark for this member, remove `marks.<memberId>` and bump `updatedAt`,
 *     in `writeBatch` chunks of at most 450.
 *  3. Delete the member last.
 * Steps 2 and 3 are started together, not awaited, and tracked as ONE logical change ("member.delete").
 * Only the read in step 1 is awaited (it is served from the cache when offline). `name` is the label shown in the
 * failed-changes list. Retry (in the same page session) repeats the whole cascade.
 */
export async function deleteMember(classId: string, uid: string, memberId: string, name: string): Promise<void> {
  requireClassId(classId);
  if (!isDocId(memberId)) invalidInput("Invalid member ID", "app/invalid-id");
  const db = requireDb();

  const refs = await sessionsWithMember(db, classId, uid, memberId);
  const retry = async () => commitMemberDelete(db, classId, memberId, await sessionsWithMember(db, classId, uid, memberId));
  track(changeMeta("member.delete", name), commitMemberDelete(db, classId, memberId, refs), retry);
}
