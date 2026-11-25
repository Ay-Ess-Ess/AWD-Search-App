/**
 * Settings of the United search worker, read once at start from the
 * environment and from `.env.local` (the same file the website reads).
 *
 *   UNITED_WORKER_URL           where the worker listens (default http://127.0.0.1:4100)
 *   UNITED_WORKER_SECRET        shared with the website; every request must carry it
 *   UNITED_WORKER_DAILY_LIMIT   most searches per account per day (default 60)
 *   UNITED_WORKER_GAP_SECONDS   least time between two searches of one account (default 20)
 *   UNITED_WORKER_IDLE_MINUTES  an account's window closes after this long without searches (default 120)
 *   UNITED_WORKER_CAPTURE       "1" saves United's raw answers under .worker-data/captures
 *
 * Optional auto sign-in (so you do not type an account's email and password
 * every time): put them in .worker-data/credentials.json, keyed by the account
 * label. See ./credentials.ts and .worker-data/credentials.example.json.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const ENV_FILE = join(ROOT, ".env.local");
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

export const DEFAULT_WORKER_URL = "http://127.0.0.1:4100";
const MIN_SECRET_LENGTH = 24;

function wholeNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function readSecret(): string {
  const secret = process.env.UNITED_WORKER_SECRET ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    const example = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "");
    console.error(
      `UNITED_WORKER_SECRET is missing or shorter than ${MIN_SECRET_LENGTH} characters.\n` +
        "Add it to .env.local (see .env.example), for example:\n" +
        `  UNITED_WORKER_SECRET=${example}`,
    );
    process.exit(1);
  }
  return secret;
}

const url = new URL(process.env.UNITED_WORKER_URL ?? DEFAULT_WORKER_URL);

export const WORKER_CONFIG = {
  host: url.hostname,
  port: Number(url.port || 80),
  secret: readSecret(),
  dataDir: join(ROOT, ".worker-data"),
  dailyLimit: wholeNumber("UNITED_WORKER_DAILY_LIMIT", 60),
  gapMs: wholeNumber("UNITED_WORKER_GAP_SECONDS", 20) * 1000,
  jitterMs: wholeNumber("UNITED_WORKER_JITTER_SECONDS", 8) * 1000,
  capture: process.env.UNITED_WORKER_CAPTURE === "1",
  /** An account's window closes after this long without searches. */
  idleMs: wholeNumber("UNITED_WORKER_IDLE_MINUTES", 120) * 60_000,
  /** How long one results page may take before the search gives up. */
  searchTimeoutMs: 60_000,
  /** How long a sign-in window waits for the person signing in. */
  signInWaitMs: 15 * 60_000,
} as const;
