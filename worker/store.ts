/**
 * The worker's memory: the United accounts and whether United refused this
 * computer. Kept in one JSON file under .worker-data so it survives
 * restarts. No password is stored: a person signs in by hand once in the
 * account's Chrome window, and United's session lives in that account's
 * Chrome profile folder next to this file.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AwardAccount, MachineBlock } from "../src/core/award-search";
import { WORKER_CONFIG } from "./config";

/** An account as saved: the daily count is kept with the day it belongs to. */
export interface StoredAccount extends Omit<AwardAccount, "searchesToday" | "windowClosesAt"> {
  countedDay: string | null;
  countOnDay: number;
}

interface StoredState {
  version: 3;
  accounts: StoredAccount[];
  machineBlock: MachineBlock | null;
}

const STATE_FILE = join(WORKER_CONFIG.dataDir, "state.json");

let state: StoredState = { version: 3, accounts: [], machineBlock: null };
let writing: Promise<void> = Promise.resolve();

/**
 * Older versions stored a member number and password (version 2) or had no
 * messages (version 1). Both become accounts that a person signs in to by
 * hand; any saved password is dropped.
 */
function upgrade(saved: { version: number; accounts: unknown[] }): StoredState | null {
  if (saved.version === 3) return saved as StoredState;
  if (saved.version !== 1 && saved.version !== 2) return null;
  const accounts = (saved.accounts as Array<Record<string, unknown>>).map((old) => {
    const { credentials, memberHint, ...account } = old;
    void credentials;
    void memberHint;
    return {
      ...account,
      state: account.state === "banned" ? "banned" : "needs_sign_in",
      signInMessage: null,
    } as unknown as StoredAccount;
  });
  return { version: 3, accounts, machineBlock: null };
}

export async function loadStore(): Promise<void> {
  await mkdir(WORKER_CONFIG.dataDir, { recursive: true });
  try {
    const saved = JSON.parse(await readFile(STATE_FILE, "utf8")) as {
      version: number;
      accounts: unknown[];
    };
    const upgraded = upgrade(saved);
    if (upgraded) {
      state = upgraded;
      // Saves the upgrade at once, so an old saved password leaves the disk now.
      if (saved.version !== 3) await changeState(() => undefined);
    }
  } catch {
    // First start: nothing saved yet.
  }
}

export function readState(): Readonly<StoredState> {
  return state;
}

/** Changes the state and saves it. Saves run one after the other. */
export function changeState(change: (draft: StoredState) => void): Promise<void> {
  change(state);
  const snapshot = JSON.stringify(state, null, 2);
  writing = writing.then(async () => {
    const temporary = `${STATE_FILE}.tmp`;
    await writeFile(temporary, snapshot, { encoding: "utf8", mode: 0o600 });
    await rename(temporary, STATE_FILE);
  });
  return writing;
}

export function profileDir(accountId: string): string {
  return join(WORKER_CONFIG.dataDir, "profiles", accountId);
}
