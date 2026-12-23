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
import {
  DEFAULT_CONCURRENT_SEARCHES,
  DEFAULT_SEARCHES_PER_ACCOUNT,
} from "../src/core/award-search";
import { WORKER_CONFIG } from "./config";

/** An account as saved: the daily count is kept with the day it belongs to. */
export interface StoredAccount
  extends Omit<AwardAccount, "searchesToday" | "windowOpen" | "windowClosesAt"> {
  countedDay: string | null;
  countOnDay: number;
}

interface StoredState {
  version: 6;
  accounts: StoredAccount[];
  machineBlock: MachineBlock | null;
  /** How long a window stays open without a search before it closes, in minutes. */
  idleMinutes: number;
  /** How many account windows may run a search at the same time. */
  maxConcurrentSearches: number;
  /** How many searches one account may run at once, each in its own tab. */
  maxSearchesPerAccount: number;
}

const STATE_FILE = join(WORKER_CONFIG.dataDir, "state.json");

/** The idle-close delay a brand-new (or older) state starts with. */
const DEFAULT_IDLE_MINUTES = WORKER_CONFIG.defaultIdleMinutes;

let state: StoredState = {
  version: 6,
  accounts: [],
  machineBlock: null,
  idleMinutes: DEFAULT_IDLE_MINUTES,
  maxConcurrentSearches: DEFAULT_CONCURRENT_SEARCHES,
  maxSearchesPerAccount: DEFAULT_SEARCHES_PER_ACCOUNT,
};
let writing: Promise<void> = Promise.resolve();

/**
 * Older versions stored a member number and password (version 2) or had no
 * messages (version 1); both become accounts a person signs in to by hand, and
 * any saved password is dropped. Version 3 had no stored idle delay, so it gets
 * the default. Version 4 had no stored window cap, and version 5 no stored
 * per-account cap, so each gets its default. Anything newer than we know is refused.
 */
function upgrade(saved: {
  version: number;
  accounts: unknown[];
  machineBlock?: MachineBlock | null;
  idleMinutes?: unknown;
  maxConcurrentSearches?: unknown;
  maxSearchesPerAccount?: unknown;
}): StoredState | null {
  if (![1, 2, 3, 4, 5, 6].includes(saved.version)) return null;
  const accounts =
    saved.version === 1 || saved.version === 2
      ? (saved.accounts as Array<Record<string, unknown>>).map((old) => {
          const { credentials, memberHint, ...account } = old;
          void credentials;
          void memberHint;
          return {
            ...account,
            state: account.state === "banned" ? "banned" : "needs_sign_in",
            signInMessage: null,
          } as unknown as StoredAccount;
        })
      : (saved.accounts as StoredAccount[]);
  const idleMinutes =
    typeof saved.idleMinutes === "number" && saved.idleMinutes > 0
      ? saved.idleMinutes
      : DEFAULT_IDLE_MINUTES;
  const maxConcurrentSearches =
    typeof saved.maxConcurrentSearches === "number" && saved.maxConcurrentSearches > 0
      ? saved.maxConcurrentSearches
      : DEFAULT_CONCURRENT_SEARCHES;
  const maxSearchesPerAccount =
    typeof saved.maxSearchesPerAccount === "number" && saved.maxSearchesPerAccount > 0
      ? saved.maxSearchesPerAccount
      : DEFAULT_SEARCHES_PER_ACCOUNT;
  return {
    version: 6,
    accounts,
    machineBlock: saved.machineBlock ?? null,
    idleMinutes,
    maxConcurrentSearches,
    maxSearchesPerAccount,
  };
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
      if (saved.version !== 6) await changeState(() => undefined);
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
