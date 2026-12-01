import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    // Rules tests (tests/rules) need the Firestore emulator and run via a separate script (TASK-004).
    include: ["tests/unit/**/*.test.ts", "src/**/*.test.ts"],
  },
});
