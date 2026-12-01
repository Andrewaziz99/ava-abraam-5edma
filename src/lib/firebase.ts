// Firebase client init (architecture §2 "Auth init", ADR-001). Browser only, and lazy:
// nothing runs at import time, so the app builds and renders with empty env vars.
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  initializeAuth,
  type Auth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from "firebase/firestore";
import { readFirebaseConfig } from "./firebase-config";

export type Firebase = { app: FirebaseApp; auth: Auth; db: Firestore };

// Literal property reads so Next.js can inline the values at build time.
const result = readFirebaseConfig({
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS,
});

/** Names of missing env vars (empty when configured). Names only, never values. */
export const missingFirebaseEnv: readonly string[] = result.ok ? [] : result.missing;

export const isFirebaseConfigured = result.ok;

let instance: Firebase | null = null;

/**
 * Returns the Firebase services, or null when the config is missing or when called on the server.
 * Call from effects and event handlers only.
 */
export function getFirebase(): Firebase | null {
  if (!result.ok || typeof window === "undefined") return null;
  if (instance) return instance;

  const fresh = getApps().length === 0;
  const app = fresh ? initializeApp(result.config) : getApp();

  // No popup/redirect resolver: avoids the auth iframe and keeps the CSP tight.
  // On Fast Refresh the app may already have auth initialised, so fall back to getAuth.
  let auth: Auth;
  try {
    auth = initializeAuth(app, { persistence: browserLocalPersistence });
  } catch {
    auth = getAuth(app);
  }

  // Memory-only cache: no IndexedDB, so nothing survives logout or a reload (US-003).
  let db: Firestore;
  try {
    db = initializeFirestore(app, { localCache: memoryLocalCache() });
  } catch {
    db = getFirestore(app);
  }

  if (fresh && result.useEmulators) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  instance = { app, auth, db };
  return instance;
}
