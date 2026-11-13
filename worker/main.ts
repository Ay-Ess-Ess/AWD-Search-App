/**
 * The United search worker: a program on a home computer that keeps one
 * real Chrome window per United account. A person signs in to each account
 * by hand once; after that every search changes the search in that
 * account's tab, and the window closes after 2 hours without searches.
 *
 *   npm run worker
 *
 * Its settings are described in ./config.ts and .env.example.
 */
import { resetInterruptedSignIns } from "./accounts";
import { startServer } from "./server";
import { closeAllWindows } from "./sessions";
import { loadStore } from "./store";

async function main(): Promise<void> {
  await loadStore();
  await resetInterruptedSignIns();
  startServer();
}

// Ctrl+C closes the Chrome windows first, so their profiles are saved cleanly.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void closeAllWindows().finally(() => process.exit(0));
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
