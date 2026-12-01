import { defineConfig } from "vitest/config";

// Firestore security rules tests (TASK-004). Needs the Firestore emulator, so run them through
// `npm run test:rules`, which wraps this config in `firebase emulators:exec` (sets FIRESTORE_EMULATOR_HOST).
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rules/**/*.test.ts"],
    // All files share one emulator and clear it between tests, so they must not run in parallel.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
