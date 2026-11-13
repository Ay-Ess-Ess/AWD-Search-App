import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against the production build, in the Google Chrome
 * that is already installed (no extra browser download):
 *
 *   npm run build
 *   npm run e2e
 */
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  // One browser at a time keeps the tests gentle on small machines.
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
