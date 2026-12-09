"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { getFirebase, isFirebaseConfigured, missingFirebaseEnv, prepareFirebase } from "./firebase";

export type AuthState =
  | { status: "loading" }
  | { status: "config-missing" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: User };

const AuthContext = createContext<AuthState>({ status: "loading" });

/** Current auth state. `loading` until Firebase has resolved the stored session. */
export function useAuth(): AuthState {
  return useContext(AuthContext);
}

/** Wraps onAuthStateChanged. Never touches Firebase when the env vars are missing. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(
    isFirebaseConfigured ? { status: "loading" } : { status: "config-missing" },
  );

  useEffect(() => {
    if (!isFirebaseConfigured) {
      if (process.env.NODE_ENV !== "production") {
        console.error(`Firebase config missing: ${missingFirebaseEnv.join(", ")} (see .env.example)`);
      }
      return;
    }
    // Storage-ready gate (ADR-002 §1): the cache type is chosen by an async probe, so nothing else may touch
    // Firestore before it finished. We stay in `loading` until then; pages render only after `signed-in`.
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void prepareFirebase().then(() => {
      if (cancelled) return;
      const fb = getFirebase();
      if (!fb) {
        setState({ status: "config-missing" });
        return;
      }
      unsubscribe = onAuthStateChanged(
        fb.auth,
        (user) => setState(user ? { status: "signed-in", user } : { status: "signed-out" }),
        () => setState({ status: "signed-out" }),
      );
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}
