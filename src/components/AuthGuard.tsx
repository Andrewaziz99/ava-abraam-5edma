"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { ConfigMissing } from "./ConfigMissing";
import { LoadingScreen } from "./LoadingScreen";

/**
 * Protects the (app) routes (REQ-004). This only improves UX: Firestore rules are the real boundary.
 * Children render only when signed in, so no app data is ever mounted for a logged-out user.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status === "signed-out") router.replace("/login");
  }, [auth.status, router]);

  if (auth.status === "config-missing") return <ConfigMissing />;
  if (auth.status !== "signed-in") return <LoadingScreen />;
  return <>{children}</>;
}

/** For /login and /signup: a signed-in user is sent on to the app. */
export function GuestGuard({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status === "signed-in") router.replace("/classes");
  }, [auth.status, router]);

  if (auth.status === "config-missing") return <ConfigMissing />;
  if (auth.status === "loading" || auth.status === "signed-in") return <LoadingScreen />;
  return <>{children}</>;
}
