/**
 * The worker's memory: the United accounts (with their encrypted number and
 * password) and whether United refused this computer. Kept in one JSON file
 * under .worker-data so it survives restarts; each account's browser session
 * lives in its own Chrome profile folder next to it.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AwardAccount, MachineBlock } from "../src/core/award-search";
import { WORKER_CONFIG } from "./config";
import type { Sealed } from "./secrets";

/** An account as saved: the daily count is kept with the day it belongs to. */
export interface StoredAccount extends Omit<AwardAccount, "searchesToday"> {
  countedDay: string | null;
  countOnDay: number;
  /** The encrypted member number and password; null when none were given. */
  credentials: Sealed | null;
}

interface StoredState {
  version: 2;
  accounts: StoredAccount[];
  machineBlock: MachineBlock | null;
}

const STATE_FILE = join(WORKER_CONFIG.dataDir, "state.json");

let state: StoredState = { version: 2, accounts: [], machineBlock: null };
let writing: Promise<void> = Promise.resolve();

/** Version 1 had no passwords (sign-in by hand): those accounts now ask for one. */
function upgrade(saved: { version: number; accounts: unknown[] }): StoredState | null {
  if (saved.version === 2) return saved as StoredState;
  if (saved.version !== 1) return null;
  const accounts = (saved.accounts as Array<Record<string, unknown>>).map(
    (account) =>
      ({
        ...account,
        state: account.state === "banned" ? "banned" : "needs_password",
        memberHint: "",
        signInMessage: null,
        credentials: null,
      }) as unknown as StoredAccount,
  );
  return { version: 2, accounts, machineBlock: null };
}

export async function loadStore(): Promise<void> {
  await mkdir(WORKER_CONFIG.dataDir, { recursive: true });
  try {
    const saved = JSON.parse(await readFile(STATE_FILE, "utf8")) as {
      version: number;
      accounts: unknown[];
    };
    state = upgrade(saved) ?? state;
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
