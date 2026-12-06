// Categories data layer (architecture §3, REQ-013..015, BR-03, BR-08). Client SDK only; the rules are the boundary.
// Path: classes/{classId}/categories/{categoryId} with fields exactly { name, ownerUid, createdAt }.
// IDs are auto-generated (addDoc): the rules require that sessions reference an existing category ID.
// Uniqueness (BR-03) cannot be enforced by rules; the page checks it against the loaded list.
import {
  addDoc,
  collection,
  deleteDoc,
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
import { CATEGORY_NAME_MAX, isDocId, normalizeName, validateName } from "../names";
import { withWriteTimeout } from "../write-timeout";

export type CategoryItem = { id: string; name: string };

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
  if (validateName(trimmed, CATEGORY_NAME_MAX) !== null) invalid("Invalid category name", "app/invalid-name");
  return trimmed;
}

/** The class's categories. The `ownerUid` filter is required by the rules (list needs it). Unsorted. */
export async function listCategories(classId: string, uid: string): Promise<CategoryItem[]> {
  requireClassId(classId);
  const snap = await getDocs(
    query(collection(requireDb(), "classes", classId, "categories"), where("ownerUid", "==", uid)),
  );
  return snap.docs.map((d) => ({ id: d.id, name: String(d.data().name ?? "") }));
}

/** Adds a category (trimmed, 1..40) with an auto-generated ID. Returns the stored category. */
export async function addCategory(classId: string, uid: string, name: string): Promise<CategoryItem> {
  requireClassId(classId);
  const trimmed = requireName(name);
  // BUG-002 (temporary, replaced by the v0.2 offline work): fail fast offline, give up after a timeout.
  const ref = await withWriteTimeout(() =>
    addDoc(collection(requireDb(), "classes", classId, "categories"), {
      name: trimmed,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    }),
  );
  return { id: ref.id, name: trimmed };
}

/** Renames a category. Only `name` changes (the rules deny anything else); sessions reference the ID, so history is kept. */
export async function renameCategory(classId: string, categoryId: string, name: string): Promise<string> {
  requireClassId(classId);
  if (!isDocId(categoryId)) invalid("Invalid category ID", "app/invalid-id");
  const trimmed = requireName(name);
  await withWriteTimeout(() =>
    updateDoc(doc(requireDb(), "classes", classId, "categories", categoryId), { name: trimmed }),
  );
  return trimmed;
}

/**
 * Delete cascade (architecture §3, REQ-015, BR-08):
 *  1. Query sessions with `ownerUid == uid AND categoryId == id`.
 *  2. Delete them in `writeBatch` chunks of at most 450.
 *  3. Delete the category last. A failed run is safe to retry: the category still exists.
 *     (Sessions are deleted first because the session create rule needs the category to exist.)
 */
export async function deleteCategory(classId: string, uid: string, categoryId: string): Promise<void> {
  requireClassId(classId);
  if (!isDocId(categoryId)) invalid("Invalid category ID", "app/invalid-id");
  const db = requireDb();

  const sessions = await getDocs(
    query(
      collection(db, "classes", classId, "sessions"),
      where("ownerUid", "==", uid),
      where("categoryId", "==", categoryId),
    ),
  );

  for (const group of chunk(sessions.docs)) {
    const batch = writeBatch(db);
    for (const s of group) batch.delete(s.ref);
    await withWriteTimeout(() => batch.commit());
  }

  await withWriteTimeout(() => deleteDoc(doc(db, "classes", classId, "categories", categoryId)));
}
