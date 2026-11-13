/**
 * The United search worker: a program that runs next to the website, keeps
 * the team's United accounts signed in (each in its own Chrome profile) and
 * runs award searches in a real Chrome window when the website asks.
 *
 *   npm run worker
 *
 * Its settings are described in ./config.ts and .env.example.
 */
import { resetInterruptedSignIns } from "./accounts";
import { startServer } from "./server";
import { loadStore } from "./store";

async function main(): Promise<void> {
  await loadStore();
  await resetInterruptedSignIns();
  startServer();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
