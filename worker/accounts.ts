/**
 * The United accounts: add, remove, change state, count searches, and pick
 * the account for the next search.
 */
import { rm } from "node:fs/promises";
import type {
  AwardAccount,
  AwardAccountState,
  BanReason,
  MachineBlock,
} from "../src/core/award-search";
import { canSearchWith, hasLiveSearch } from "../src/core/award-search";
import { changeState, profileDir, readState, type StoredAccount } from "./store";

/** The airline an account is for when none was saved (accounts predate the choice). */
export const DEFAULT_AIRLINE_CODE = "united";

/** When each open window closes if no search uses it (set by sessions.ts). */
const windowCloseTimes = new Map<string, number>();

export function setWindowCloseTime(accountId: string, at: number | null): void {
  if (at === null) windowCloseTimes.delete(accountId);
  else windowCloseTimes.set(accountId, at);
}

/** Which accounts have a real browser window open right now (set by sessions.ts). */
const openWindows = new Set<string>();

export function setWindowOpen(accountId: string, open: boolean): void {
  if (open) {
    openWindows.add(accountId);
  } else {
    openWindows.delete(accountId);
    windowCloseTimes.delete(accountId);
  }
}

/** Today on the worker computer, e.g. "2026-11-13". */
function today(): string {
  return new Date().toLocaleDateString("en-CA");
}

function nowIso(): string {
  return new Date().toISOString();
}

export function toPublicAccount(account: StoredAccount): AwardAccount {
  const { countedDay, countOnDay, ...rest } = account;
  const closesAt = windowCloseTimes.get(account.id);
  return {
    ...rest,
    // Accounts saved before airlines were chosen are United accounts.
    airlineCode: account.airlineCode ?? DEFAULT_AIRLINE_CODE,
    searchesToday: countedDay === today() ? countOnDay : 0,
    windowOpen: openWindows.has(account.id),
    windowClosesAt: closesAt === undefined ? null : new Date(closesAt).toISOString(),
  };
}

export function listAccounts(): AwardAccount[] {
  return readState().accounts.map(toPublicAccount);
}

export function findAccount(id: string): AwardAccount | null {
  const account = readState().accounts.find((candidate) => candidate.id === id);
  return account ? toPublicAccount(account) : null;
}

export async function addAccount(label: string, airlineCode: string): Promise<AwardAccount> {
  const account: StoredAccount = {
    id: crypto.randomUUID(),
    label,
    airlineCode,
    state: "needs_sign_in",
    signInMessage: null,
    bannedReason: null,
    bannedAt: null,
    bannedMessage: null,
    signedInAt: null,
    lastSearchAt: null,
    createdAt: nowIso(),
    countedDay: null,
    countOnDay: 0,
  };
  await changeState((draft) => {
    draft.accounts.push(account);
  });
  return toPublicAccount(account);
}

/** Removes the account and its browser profile (United's session). */
export async function removeAccount(id: string): Promise<void> {
  await changeState((draft) => {
    draft.accounts = draft.accounts.filter((account) => account.id !== id);
  });
  await rm(profileDir(id), { recursive: true, force: true });
}

function changeAccount(id: string, change: (account: StoredAccount) => void): Promise<void> {
  return changeState((draft) => {
    const account = draft.accounts.find((candidate) => candidate.id === id);
    if (account) change(account);
  });
}

/** A banned account keeps its ban until an admin clears it. */
export function setState(
  id: string,
  state: Exclude<AwardAccountState, "banned">,
  message: string | null = null,
): Promise<void> {
  return changeAccount(id, (account) => {
    if (account.state === "banned") return;
    if (state === "ready" && account.state !== "ready") account.signedInAt = nowIso();
    account.state = state;
    account.signInMessage = message;
  });
}

export function markBanned(id: string, reason: BanReason, message: string | null): Promise<void> {
  return changeAccount(id, (account) => {
    account.state = "banned";
    account.bannedReason = reason;
    account.bannedAt = nowIso();
    account.bannedMessage = message;
  });
}

/** An admin checked a banned account: it needs a new sign-in before it searches again. */
export function clearBan(id: string): Promise<void> {
  return changeAccount(id, (account) => {
    account.state = "needs_sign_in";
    account.bannedReason = null;
    account.bannedAt = null;
    account.bannedMessage = null;
  });
}

export function countSearch(id: string): Promise<void> {
  return changeAccount(id, (account) => {
    const day = today();
    account.countOnDay = account.countedDay === day ? account.countOnDay + 1 : 1;
    account.countedDay = day;
    account.lastSearchAt = nowIso();
  });
}

/** A sign-in in progress (or waiting for a code) does not survive a restart of the worker. */
export function resetInterruptedSignIns(): Promise<void> {
  return changeState((draft) => {
    for (const account of draft.accounts) {
      if (account.state === "signing_in" || account.state === "awaiting_code") {
        account.state = "needs_sign_in";
      }
    }
  });
}

/** The usable account that searched longest ago, or null when there is none. */
export function pickAccount(): AwardAccount | null {
  const usable = listAccounts().filter(
    (account) => hasLiveSearch(account.airlineCode) && canSearchWith(account),
  );
  usable.sort((a, b) => (a.lastSearchAt ?? "").localeCompare(b.lastSearchAt ?? ""));
  return usable[0] ?? null;
}

export function machineBlock(): MachineBlock | null {
  return readState().machineBlock;
}

export function setMachineBlock(block: MachineBlock | null): Promise<void> {
  return changeState((draft) => {
    draft.machineBlock = block;
  });
}

/** The idle-close delay for windows, in minutes (the admin can change it). */
export function idleMinutes(): number {
  return readState().idleMinutes;
}

/** The idle-close delay in milliseconds, for the window timers in sessions.ts. */
export function idleMs(): number {
  return readState().idleMinutes * 60_000;
}

export function setIdleMinutes(minutes: number): Promise<void> {
  return changeState((draft) => {
    draft.idleMinutes = minutes;
  });
}
