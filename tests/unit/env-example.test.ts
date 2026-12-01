import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// NFR-001: .env.example must list the expected keys and carry no real values.
describe(".env.example", () => {
  const lines = readFileSync(join(process.cwd(), ".env.example"), "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  it("declares exactly the public Firebase config keys", () => {
    const keys = lines.map((l) => l.split("=")[0]);
    expect(keys).toEqual([
      "NEXT_PUBLIC_FIREBASE_API_KEY",
      "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
      "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
      "NEXT_PUBLIC_FIREBASE_APP_ID",
      "NEXT_PUBLIC_USE_FIREBASE_EMULATORS",
    ]);
  });

  it("has empty values only", () => {
    for (const line of lines) {
      expect(line.slice(line.indexOf("=") + 1)).toBe("");
    }
  });
});
