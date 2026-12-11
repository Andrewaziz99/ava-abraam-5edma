// Firebase client init (architecture §2 "Auth init", ADR-001, ADR-002 §1). Browser only, and lazy:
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
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { readFirebaseConfig } from "./firebase-config";
import { clearSessionKeys, deleteFirestoreDatabases } from "./session-wipe";
import { probeIndexedDb } from "./storage-probe";

export type Firebase = { app: FirebaseApp; auth: Auth; db: Firestore };

/** "persistent" = IndexedDB cache (offline-first); "memory" = fallback when IndexedDB is unusable (NFR-008). */
export type PersistenceMode = "persistent" | "memory";

/** localStorage flag set while a logout wipe is running; finished at startup if it did not complete (TASK-021). */
export const WIPE_FLAG_KEY = "5edma.wipe";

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
let mode: PersistenceMode | null = null;
let preparing: Promise<void> | null = null;

/** The cache in use, or null before `prepareFirebase()` finished (or on the server). */
export function persistenceMode(): PersistenceMode | null {
  return mode;
}

/** True when the Firestore cache lives in IndexedDB (offline use works). False on the memory fallback. */
export function isPersistent(): boolean {
  return mode === "persistent";
}

/**
 * Startup hook of the "storage ready" gate (TASK-014, finished in TASK-021): if `5edma.wipe` is still set from an
 * interrupted logout or uid-change wipe, finish it here, before the first Firestore instance exists. No Firestore
 * instance is available yet, so the IndexedDB databases are deleted directly; the flag is removed only on success
 * (otherwise the next start retries).
 */
async function runPendingWipe(): Promise<void> {
  if (!result.ok) return;
  if (localStorage.getItem(WIPE_FLAG_KEY) === null) return;
  const ok = await deleteFirestoreDatabases(window.indexedDB, [
    `firestore/[DEFAULT]/${result.config.projectId}/main`,
  ]);
  clearSessionKeys(localStorage);
  if (ok) localStorage.removeItem(WIPE_FLAG_KEY);
}

/**
 * Async startup work that must finish before the first `getFirebase()`: the pending-wipe hook and the IndexedDB
 * probe that picks the cache type. Idempotent, browser only, never rejects. `AuthProvider` is the only early
 * caller and keeps `status: "loading"` until this resolves, so pages never see a half-ready Firebase.
 */
export function prepareFirebase(): Promise<void> {
  if (typeof window === "undefined" || !result.ok) return Promise.resolve();
  if (!preparing) {
    preparing = (async () => {
      try {
        await runPendingWipe();
      } catch {
        // a failed wipe keeps its flag and is retried on the next start
      }
      const usable = await probeIndexedDb(window.indexedDB).catch(() => false);
      mode = usable ? "persistent" : "memory";
    })();
  }
  return preparing;
}

function createFirestore(app: FirebaseApp, fresh: boolean): Firestore {
  if (mode === "persistent") {
    try {
      // Multi-tab: the installed PWA window and a browser tab share one origin (ADR-002 §1).
      return initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
    } catch {
      // Fast Refresh: Firestore already exists with these options. Otherwise the cache could not start.
      if (!fresh) return getFirestore(app);
      mode = "memory";
    }
  }
  try {
    return initializeFirestore(app, { localCache: memoryLocalCache() });
  } catch {
    return getFirestore(app);
  }
}

/**
 * Returns the Firebase services, or null when the config is missing, when called on the server, or before
 * `prepareFirebase()` has finished (in that case it starts it; call again after it resolves).
 * Call from effects and event handlers only.
 */
export function getFirebase(): Firebase | null {
  if (!result.ok || typeof window === "undefined") return null;
  if (instance) return instance;
  if (mode === null) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("getFirebase() called before prepareFirebase() finished; only AuthProvider may call it early.");
    }
    void prepareFirebase();
    return null;
  }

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

  const db = createFirestore(app, fresh);

  if (fresh && result.useEmulators) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  instance = { app, auth, db };
  return instance;
}

let persistAsked = false;

/** Asks the browser not to evict our storage (ADR-002 §1, Android/desktop). Once per page load; the answer is ignored. */
export function requestPersistentStorage(): void {
  if (persistAsked || typeof navigator === "undefined") return;
  persistAsked = true;
  try {
    void navigator.storage?.persist?.()?.catch(() => undefined);
  } catch {
    // not supported: nothing to do
  }
}
