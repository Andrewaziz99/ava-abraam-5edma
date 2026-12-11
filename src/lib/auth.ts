// Auth actions (REQ-001..003) and the session wipe (REQ-041, ADR-002 §6, TASK-021).
// Errors are thrown as Firebase errors; map them with `authErrorKey`.
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  type UserCredential,
} from "firebase/auth";
import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from "firebase/firestore";
import { CONFIG_MISSING_CODE } from "./errors";
import { WIPE_FLAG_KEY, getFirebase } from "./firebase";
import {
  FLUSH_TIMEOUT_MS,
  LAST_UID_KEY,
  clearSessionKeys,
  deleteFirestoreDatabases,
  settledWithin,
  uidChangeAction,
} from "./session-wipe";
import { clearSyncState } from "./sync/tracker";

function requireFirebase() {
  const fb = getFirebase();
  if (!fb) throw Object.assign(new Error("Firebase is not configured"), { code: CONFIG_MISSING_CODE });
  return fb;
}

/** What the caller must do after a successful sign-in. */
export type SignInOutcome =
  /** Same user, or first launch of a v0.1 user: continue with a normal client-side navigation. */
  | "ready"
  /** A different user than the one whose data was on the device: it was wiped; do a hard navigation. */
  | "reload";

function readLastUid(): string | null {
  try {
    return localStorage.getItem(LAST_UID_KEY);
  } catch {
    return null;
  }
}

/** Remembers whose data is in the cache. Never overwrites a different uid (that case is a wipe, see below). */
export function adoptUid(uid: string): void {
  try {
    if (uidChangeAction(readLastUid(), uid) !== "wipe") localStorage.setItem(LAST_UID_KEY, uid);
  } catch {
    // storage blocked: no uid-change protection on this device, the data layer still filters by ownerUid
  }
}

/** True when `uid` differs from the user whose data is cached on this device. */
export function isOtherUser(uid: string): boolean {
  return uidChangeAction(readLastUid(), uid) === "wipe";
}

/**
 * Removes everything of the previous user from this device: terminates Firestore, clears its IndexedDB cache, the
 * sync journal and the `5edma.*` keys. Does NOT sign out and does NOT reload; the caller navigates with
 * `window.location.replace(...)` so a fresh SDK starts. `5edma.wipe` stays set until the databases are really gone,
 * so an interrupted wipe is finished by `runPendingWipe()` at the next start.
 */
export async function wipeDevice(): Promise<void> {
  const fb = requireFirebase();
  localStorage.setItem(WIPE_FLAG_KEY, "1");
  clearSyncState(); // BEFORE terminate: rejections caused by termination are ignored afterwards
  try {
    await terminate(fb.db);
    await clearIndexedDbPersistence(fb.db);
  } catch {
    // another tab holds the cache, or it was never persistent: the direct delete below is the safety net
  }
  const deleted = await deleteFirestoreDatabases(window.indexedDB, [
    `firestore/[DEFAULT]/${fb.app.options.projectId ?? ""}/main`,
  ]);
  clearSessionKeys(localStorage);
  if (deleted) localStorage.removeItem(WIPE_FLAG_KEY);
}

/** Waits for the SDK to confirm pending writes, at most `timeoutMs`. True = everything was sent. */
export function flushPendingWrites(timeoutMs: number = FLUSH_TIMEOUT_MS): Promise<boolean> {
  const fb = getFirebase();
  if (!fb) return Promise.resolve(true);
  return settledWithin(waitForPendingWrites(fb.db), timeoutMs);
}

/** Wipes the device, then signs out. The caller finishes with `window.location.replace("/login")` (BUG-008). */
export async function logOut(): Promise<void> {
  const fb = requireFirebase();
  await wipeDevice();
  await signOut(fb.auth);
}

async function finishSignIn(credential: UserCredential): Promise<SignInOutcome> {
  const uid = credential.user.uid;
  if (isOtherUser(uid)) {
    await wipeDevice();
    localStorage.setItem(LAST_UID_KEY, uid);
    return "reload";
  }
  adoptUid(uid);
  return "ready";
}

export async function signUp(email: string, password: string): Promise<SignInOutcome> {
  return finishSignIn(await createUserWithEmailAndPassword(requireFirebase().auth, email.trim(), password));
}

export async function logIn(email: string, password: string): Promise<SignInOutcome> {
  return finishSignIn(await signInWithEmailAndPassword(requireFirebase().auth, email.trim(), password));
}
