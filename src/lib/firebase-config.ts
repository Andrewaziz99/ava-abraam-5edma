// Reads the public Firebase web config from env values. Pure (no Firebase import) so it is unit-testable.
// The caller must pass `process.env.NEXT_PUBLIC_*` as literal property reads: Next.js only inlines them that way.

export type FirebaseEnv = {
  NEXT_PUBLIC_FIREBASE_API_KEY?: string;
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
  NEXT_PUBLIC_FIREBASE_APP_ID?: string;
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS?: string;
};

export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
};

export type FirebaseConfigResult =
  | { ok: true; config: FirebaseWebConfig; useEmulators: boolean }
  | { ok: false; missing: string[] };

const REQUIRED = [
  ["NEXT_PUBLIC_FIREBASE_API_KEY", "apiKey"],
  ["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "authDomain"],
  ["NEXT_PUBLIC_FIREBASE_PROJECT_ID", "projectId"],
  ["NEXT_PUBLIC_FIREBASE_APP_ID", "appId"],
] as const;

/** Placeholder values for emulator mode only. They match `.firebaserc` (demo-5edma) and talk to no real project. */
const EMULATOR_DEFAULTS: FirebaseWebConfig = {
  apiKey: "demo-api-key",
  authDomain: "localhost",
  projectId: "demo-5edma",
  appId: "demo-app-id",
};

export function readFirebaseConfig(env: FirebaseEnv): FirebaseConfigResult {
  const useEmulators = env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS?.trim().toLowerCase() === "true";

  const config: Partial<FirebaseWebConfig> = {};
  const missing: string[] = [];
  for (const [envName, field] of REQUIRED) {
    const value = env[envName]?.trim();
    if (value) config[field] = value;
    else if (useEmulators) config[field] = EMULATOR_DEFAULTS[field];
    else missing.push(envName);
  }

  if (missing.length > 0) return { ok: false, missing };
  return { ok: true, config: config as FirebaseWebConfig, useEmulators };
}
