// Auth actions (REQ-001..003). Errors are thrown as Firebase errors; map them with `authErrorKey`.
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { CONFIG_MISSING_CODE } from "./errors";
import { getFirebase } from "./firebase";

function requireAuth() {
  const fb = getFirebase();
  if (!fb) throw Object.assign(new Error("Firebase is not configured"), { code: CONFIG_MISSING_CODE });
  return fb.auth;
}

export async function signUp(email: string, password: string): Promise<void> {
  await createUserWithEmailAndPassword(requireAuth(), email.trim(), password);
}

export async function logIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(requireAuth(), email.trim(), password);
}

export async function logOut(): Promise<void> {
  await signOut(requireAuth());
}
