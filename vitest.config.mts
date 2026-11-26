import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Unit tests cover the framework-free logic in `src/core` and `src/data`, the
 * parts of the United search worker that need no browser, and the standalone
 * backend's own helpers.
 * Screens are covered by the Playwright tests in `e2e/`.
 */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "worker/**/*.test.ts", "backend/**/*.test.ts"],
  },
});
