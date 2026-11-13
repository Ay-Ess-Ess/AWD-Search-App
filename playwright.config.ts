import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build, in the Google Chrome
 * that is already installed (no extra browser download):
 *
 *   npm run e2e
 *
 * The test server builds the site itself on demo data with demo live
 * search, whatever .env.local says (a variable set here wins over the .env
 * files), so the tests never touch the real database, never contact United
 * and never need the search worker.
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
    command: `npm run build && npm run start -- --port ${PORT}`,
    env: { NEXT_PUBLIC_DATA_SOURCE: "mock", NEXT_PUBLIC_LIVE_SEARCH: "demo" },
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
