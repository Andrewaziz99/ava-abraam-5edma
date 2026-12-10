// Categories data layer (architecture §3, REQ-013..015, BR-03, BR-08). Client SDK only; the rules are the boundary.
// Path: classes/{classId}/categories/{categoryId} with fields exactly { name, ownerUid, createdAt }.
// IDs are generated on the client (`doc(collection(...))`): the rules require that sessions reference an existing
// category ID, and a category created offline must be usable at once.
// Uniqueness (BR-03) cannot be enforced by rules; the page checks it against the loaded (cached) list.
// Writes are NOT awaited (ADR-002 §2, TASK-016b): applied locally at once, tracked by the sync tracker.
import {
  collection,
  deleteDoc,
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
import { CATEGORY_NAME_MAX, isDocId, normalizeName, validateName } from "../names";
import { track } from "../sync";
import { changeMeta, invalidInput } from "../write-plan";
import { readDocs } from "./read";

export type CategoryItem = { id: string; name: string };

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
  if (validateName(trimmed, CATEGORY_NAME_MAX) !== null) invalidInput("Invalid category name", "app/invalid-name");
  return trimmed;
}

/** The class's categories. The `ownerUid` filter is required by the rules (list needs it). Unsorted. */
export async function listCategories(classId: string, uid: string): Promise<CategoryItem[]> {
  requireClassId(classId);
  const snap = await readDocs(
    query(collection(requireDb(), "classes", classId, "categories"), where("ownerUid", "==", uid)),
  );
  return snap.docs.map((d) => ({ id: d.id, name: String(d.data().name ?? "") }));
}

/** Adds a category (trimmed, 1..40) and returns it at once with a client-generated id. The write is tracked, not awaited. */
export function addCategory(classId: string, uid: string, name: string): CategoryItem {
  requireClassId(classId);
  const trimmed = requireName(name);
  const ref = doc(collection(requireDb(), "classes", classId, "categories"));
  const write = () => setDoc(ref, { name: trimmed, ownerUid: uid, createdAt: serverTimestamp() });
  track(changeMeta("category.add", trimmed), write(), write);
  return { id: ref.id, name: trimmed };
}

/**
 * Renames a category. Only `name` changes (the rules deny anything else); sessions reference the ID, so history
 * is kept. Returns the stored name; the write is tracked, not awaited.
 */
export function renameCategory(classId: string, categoryId: string, name: string): string {
  requireClassId(classId);
  if (!isDocId(categoryId)) invalidInput("Invalid category ID", "app/invalid-id");
  const trimmed = requireName(name);
  const ref = doc(requireDb(), "classes", classId, "categories", categoryId);
  const write = () => updateDoc(ref, { name: trimmed });
  track(changeMeta("category.rename", trimmed), write(), write);
  return trimmed;
}

/** The sessions of the category (from the cache when offline). */
async function sessionsOfCategory(
  db: Firestore,
  classId: string,
  uid: string,
  categoryId: string,
): Promise<DocumentReference[]> {
  const sessions = await readDocs(
    query(
      collection(db, "classes", classId, "sessions"),
      where("ownerUid", "==", uid),
      where("categoryId", "==", categoryId),
    ),
  );
  return sessions.docs.map((d) => d.ref);
}

/**
 * Starts every write of the cascade without waiting between them, so the SDK queues them in this order:
 * the session deletes (batches of at most BATCH_LIMIT), then the category. Resolves when all were acknowledged.
 * (Sessions go first because the session create rule needs the category to exist.)
 */
function commitCategoryDelete(
  db: Firestore,
  classId: string,
  categoryId: string,
  sessionRefs: readonly DocumentReference[],
): Promise<unknown> {
  const writes: Promise<unknown>[] = [];
  for (const group of chunk(sessionRefs)) {
    const batch = writeBatch(db);
    for (const ref of group) batch.delete(ref);
    writes.push(batch.commit());
  }
  writes.push(deleteDoc(doc(db, "classes", classId, "categories", categoryId)));
  return Promise.all(writes);
}

/**
 * Delete cascade (architecture §3, REQ-015, BR-08), non-blocking:
 *  1. Query sessions with `ownerUid == uid AND categoryId == id`; offline this sees only the CACHED sessions
 *     (ADR-002 §3: older ones stay as orphans, which the dashboard ignores).
 *  2. Delete them in `writeBatch` chunks of at most 450, then the category.
 * Step 2 is started together, not awaited, and tracked as ONE logical change ("category.delete"). Only the read in
 * step 1 is awaited. `name` is the label shown in the failed-changes list. Retry repeats the whole cascade.
 */
export async function deleteCategory(classId: string, uid: string, categoryId: string, name: string): Promise<void> {
  requireClassId(classId);
  if (!isDocId(categoryId)) invalidInput("Invalid category ID", "app/invalid-id");
  const db = requireDb();

  const refs = await sessionsOfCategory(db, classId, uid, categoryId);
  const retry = async () =>
    commitCategoryDelete(db, classId, categoryId, await sessionsOfCategory(db, classId, uid, categoryId));
  track(changeMeta("category.delete", name), commitCategoryDelete(db, classId, categoryId, refs), retry);
}
