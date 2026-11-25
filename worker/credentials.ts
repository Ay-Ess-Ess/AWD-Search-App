/**
 * Optional sign-in details the worker types for you, so you do not enter an
 * account's email and password by hand every time United asks.
 *
 * They live ONLY on this computer, in .worker-data/credentials.json (which is
 * git-ignored, like the rest of .worker-data). The website never sees them and
 * they are never sent anywhere: the worker reads the file and types the values
 * into United's own sign-in box in the account's Chrome window. The account
 * list in state.json still holds no password.
 *
 * The file maps an account's label (the name you gave it in /manage) to its
 * details, for example:
 *
 *   {
 *     "Test account 1": { "email": "you@example.com", "password": "•••••••" },
 *     "Test account 2": { "email": "two@example.com", "password": "•••••••" }
 *   }
 *
 * It is read afresh on every sign-in, so you can edit it without restarting the
 * worker. A missing file, or an account with no entry, simply means the worker
 * waits for you to sign in by hand, exactly as before. United may still ask for
 * a one-time code (sent to your email or phone); that part is always yours to
 * finish in the window.
 *
 * The website can also push a saved sign-in to the worker (from the admin
 * panel, where it is stored in the database). Those live in memory only, keyed
 * by the account's id, and take precedence over the file. They are lost when
 * the worker restarts; the next sign-in from the website hands them over again.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { WORKER_CONFIG } from "./config";

export const CREDENTIALS_FILE = join(WORKER_CONFIG.dataDir, "credentials.json");

export interface AccountCredentials {
  email: string;
  password: string;
}

const entrySchema = z.object({
  email: z.string().trim().min(1),
  password: z.string().min(1),
});
/** Any other keys (such as a "__comment") are ignored, not treated as an error. */
const fileSchema = z.record(z.string(), z.unknown());

/** Labels are matched without caring about surrounding spaces or letter case. */
function normalize(label: string): string {
  return label.trim().toLowerCase();
}

/**
 * The saved email and password for one account, read fresh from disk, or null
 * when the file is missing, cannot be read, or has no entry for this label.
 * Never throws: a bad file just means "sign in by hand".
 */
export async function credentialsFor(label: string): Promise<AccountCredentials | null> {
  let parsed: Record<string, unknown>;
  try {
    const raw = JSON.parse(await readFile(CREDENTIALS_FILE, "utf8")) as unknown;
    const result = fileSchema.safeParse(raw);
    if (!result.success) {
      console.error(
        `Ignoring ${CREDENTIALS_FILE}: it is not a map of "label" to { email, password }.`,
      );
      return null;
    }
    parsed = result.data;
  } catch (error) {
    // A missing file is normal (no auto sign-in set up); anything else is logged.
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
      console.error(`Could not read ${CREDENTIALS_FILE}:`, error);
    }
    return null;
  }

  const wanted = normalize(label);
  for (const [key, value] of Object.entries(parsed)) {
    if (normalize(key) !== wanted) continue;
    const entry = entrySchema.safeParse(value);
    if (entry.success) return entry.data;
    console.error(`Ignoring ${CREDENTIALS_FILE} entry "${key}": it needs { email, password }.`);
    return null;
  }
  return null;
}

/**
 * Saved sign-ins the website pushed, kept in memory and keyed by account id.
 * They outrank the file and are used both when the admin presses "Sign in" and
 * when the worker signs an account in again by itself after United signs it out.
 */
const pushed = new Map<string, AccountCredentials>();

/** Keeps (or replaces) the saved sign-in the website pushed for an account. */
export function rememberCredentials(accountId: string, creds: AccountCredentials): void {
  pushed.set(accountId, creds);
}

/** Drops the pushed sign-in for an account (it was removed, or its sign-in was forgotten). */
export function forgetCredentials(accountId: string): void {
  pushed.delete(accountId);
}

/**
 * The sign-in to use for an account: the one the website pushed (by id) if
 * there is one, otherwise the file entry for its label, otherwise null.
 */
export async function credentialsForAccount(
  accountId: string,
  label: string,
): Promise<AccountCredentials | null> {
  return pushed.get(accountId) ?? (await credentialsFor(label));
}
