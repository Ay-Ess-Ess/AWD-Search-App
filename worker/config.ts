/**
 * Settings of the United search worker, read once at start from the
 * environment and from `.env.local` (the same file the website reads).
 *
 *   UNITED_WORKER_BIND          where the worker's HTTP server listens (default
 *                               http://127.0.0.1:4100); set http://0.0.0.0:4100 to let the
 *                               backend reach it over a private network (Tailscale)
 *   UNITED_WORKER_URL           used as the bind address when UNITED_WORKER_BIND is unset; on
 *                               the backend this is instead the address it dials the worker at
 *   UNITED_WORKER_SECRET        shared with the website; every request must carry it
 *   UNITED_WORKER_GAP_SECONDS   least time between two searches of one account (default 20)
 *   UNITED_WORKER_IDLE_MINUTES  the window-close delay a fresh worker starts with (default 60;
 *                               the admin can change it later in Admin → Accounts)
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

// Where this worker's HTTP server listens. UNITED_WORKER_BIND is the bind
// address; it falls back to UNITED_WORKER_URL (the address the backend dials)
// so a single-machine setup still works with just one value. Bind to
// http://0.0.0.0:4100 to accept the backend over a private network (Tailscale).
const bind = new URL(
  process.env.UNITED_WORKER_BIND ?? process.env.UNITED_WORKER_URL ?? DEFAULT_WORKER_URL,
);

export const WORKER_CONFIG = {
  host: bind.hostname,
  port: Number(bind.port || 80),
  secret: readSecret(),
  dataDir: join(ROOT, ".worker-data"),
  gapMs: wholeNumber("UNITED_WORKER_GAP_SECONDS", 20) * 1000,
  jitterMs: wholeNumber("UNITED_WORKER_JITTER_SECONDS", 8) * 1000,
  capture: process.env.UNITED_WORKER_CAPTURE === "1",
  /** The window-close delay a fresh worker starts with; the admin can change it later. */
  defaultIdleMinutes: wholeNumber("UNITED_WORKER_IDLE_MINUTES", 60),
  /** How long one results page may take before the search gives up. */
  searchTimeoutMs: 60_000,
  /** How long a sign-in window waits for the person signing in. */
  signInWaitMs: 15 * 60_000,
} as const;
