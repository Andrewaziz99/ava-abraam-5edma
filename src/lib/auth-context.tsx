"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { getFirebase, isFirebaseConfigured, missingFirebaseEnv } from "./firebase";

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
    const fb = getFirebase();
    if (!fb) {
      if (process.env.NODE_ENV !== "production") {
        console.error(`Firebase config missing: ${missingFirebaseEnv.join(", ")} (see .env.example)`);
      }
      return;
    }
    return onAuthStateChanged(
      fb.auth,
      (user) => setState(user ? { status: "signed-in", user } : { status: "signed-out" }),
      () => setState({ status: "signed-out" }),
    );
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}
