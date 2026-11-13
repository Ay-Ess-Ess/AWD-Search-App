/**
 * The United accounts: add, remove, change the password, change state,
 * count searches, and pick the account for the next search.
 */
import { rm } from "node:fs/promises";
import type {
  AwardAccount,
  AwardAccountState,
  BanReason,
  MachineBlock,
} from "../src/core/award-search";
import { canSearchWith, memberHint } from "../src/core/award-search";
import { WORKER_CONFIG } from "./config";
import { openCredentials, sealCredentials, type Credentials } from "./secrets";
import { changeState, profileDir, readState, type StoredAccount } from "./store";

/** Today on the worker computer, e.g. "2026-11-13". */
function today(): string {
  return new Date().toLocaleDateString("en-CA");
}

function nowIso(): string {
  return new Date().toISOString();
}

export function toPublicAccount(account: StoredAccount): AwardAccount {
  // The encrypted password never leaves the worker.
  const { countedDay, countOnDay, credentials, ...rest } = account;
  void credentials;
  return { ...rest, searchesToday: countedDay === today() ? countOnDay : 0 };
}

export function listAccounts(): AwardAccount[] {
  return readState().accounts.map(toPublicAccount);
}

export function findAccount(id: string): AwardAccount | null {
  const account = readState().accounts.find((candidate) => candidate.id === id);
  return account ? toPublicAccount(account) : null;
}

/** The account's member number and password, or null when there are none (or unreadable). */
export function credentialsOf(id: string): Credentials | null {
  const account = readState().accounts.find((candidate) => candidate.id === id);
  return account?.credentials ? openCredentials(account.credentials) : null;
}

export async function addAccount(label: string, credentials: Credentials): Promise<AwardAccount> {
  const account: StoredAccount = {
    id: crypto.randomUUID(),
    label,
    memberHint: memberHint(credentials.memberId),
    state: "ready",
    signInMessage: null,
    bannedReason: null,
    bannedAt: null,
    bannedMessage: null,
    signedInAt: null,
    lastSearchAt: null,
    createdAt: nowIso(),
    countedDay: null,
    countOnDay: 0,
    credentials: sealCredentials(credentials),
  };
  await changeState((draft) => {
    draft.accounts.push(account);
  });
  return toPublicAccount(account);
}

/** Removes the account, its saved password and its browser session. */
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

/** New number and password. A banned account stays banned until an admin clears it. */
export function setCredentials(id: string, label: string, credentials: Credentials): Promise<void> {
  return changeAccount(id, (account) => {
    account.label = label;
    account.memberHint = memberHint(credentials.memberId);
    account.credentials = sealCredentials(credentials);
    account.signInMessage = null;
    if (account.state !== "banned") account.state = "ready";
  });
}

export function setState(
  id: string,
  state: Exclude<AwardAccountState, "banned">,
  message: string | null = null,
): Promise<void> {
  return changeAccount(id, (account) => {
    if (account.state === "banned") return;
    account.state = state;
    account.signInMessage = message;
    if (state === "ready" && message === null) account.signedInAt = nowIso();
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

/** An admin checked a banned account: it may search again (it signs in again if needed). */
export function clearBan(id: string): Promise<void> {
  return changeAccount(id, (account) => {
    account.state = account.credentials ? "ready" : "needs_password";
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

/** Sign-ins and code requests do not survive a restart of the worker. */
export function resetInterruptedSignIns(): Promise<void> {
  return changeState((draft) => {
    for (const account of draft.accounts) {
      if (account.state === "signing_in" || account.state === "needs_code") {
        account.state = account.credentials ? "ready" : "needs_password";
        account.signInMessage = null;
      }
    }
  });
}

/** The usable account that searched longest ago, or null when there is none. */
export function pickAccount(): AwardAccount | null {
  const usable = listAccounts().filter((account) =>
    canSearchWith(account, WORKER_CONFIG.dailyLimit),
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
