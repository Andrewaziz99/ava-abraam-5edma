import { describe, expect, it } from "vitest";
import { readFirebaseConfig } from "../../src/lib/firebase-config";

const full = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "key",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "x.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "proj",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:2:web:3",
};

describe("readFirebaseConfig", () => {
  it("reports every missing var when the env is empty (app must still render)", () => {
    const r = readFirebaseConfig({});
    expect(r).toEqual({
      ok: false,
      missing: [
        "NEXT_PUBLIC_FIREBASE_API_KEY",
        "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
        "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
        "NEXT_PUBLIC_FIREBASE_APP_ID",
      ],
    });
  });

  it("treats empty and whitespace values as missing", () => {
    const r = readFirebaseConfig({ ...full, NEXT_PUBLIC_FIREBASE_API_KEY: "", NEXT_PUBLIC_FIREBASE_APP_ID: "  " });
    expect(r).toEqual({ ok: false, missing: ["NEXT_PUBLIC_FIREBASE_API_KEY", "NEXT_PUBLIC_FIREBASE_APP_ID"] });
  });

  it("returns the config when all four are set", () => {
    expect(readFirebaseConfig(full)).toEqual({
      ok: true,
      useEmulators: false,
      config: { apiKey: "key", authDomain: "x.firebaseapp.com", projectId: "proj", appId: "1:2:web:3" },
    });
  });

  it("emulator flag alone is enough: demo placeholders, no real project", () => {
    const r = readFirebaseConfig({ NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true" });
    expect(r).toMatchObject({ ok: true, useEmulators: true, config: { projectId: "demo-5edma" } });
  });

  it("real values win over the emulator placeholders", () => {
    const r = readFirebaseConfig({ ...full, NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "TRUE" });
    expect(r).toMatchObject({ ok: true, useEmulators: true, config: { projectId: "proj" } });
  });

  it("only the exact string 'true' enables emulators", () => {
    for (const v of ["", "1", "yes", "false"]) {
      expect(readFirebaseConfig({ NEXT_PUBLIC_USE_FIREBASE_EMULATORS: v }).ok).toBe(false);
    }
  });
});
