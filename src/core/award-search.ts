/**
 * Live award search: the shapes shared by the search worker (a program that
 * runs a real browser signed in to the team's airline accounts) and the
 * website (which asks the worker for results and shows the accounts in the
 * admin panel).
 *
 * Types and pure helpers only, like everything in src/core.
 */
import type { AwardOption, Id, IsoDateTime } from "./types";

/**
 * - ready:          has its number and password; searches use it (the worker signs in by itself)
 * - signing_in:     the worker is signing in to it right now
 * - needs_code:     the airline sent a verification code; an admin types it in
 * - needs_password: the number or password is missing, or the airline refused it
 * - banned:         the airline locked it or treated it as a robot; never used again until an admin clears it
 */
export const AWARD_ACCOUNT_STATES = [
  "ready",
  "signing_in",
  "needs_code",
  "needs_password",
  "banned",
] as const;
export type AwardAccountState = (typeof AWARD_ACCOUNT_STATES)[number];

/**
 * - locked:      the airline says the account is locked, suspended or closed
 * - robot_check: the airline asked this account to prove it is a person
 */
export const BAN_REASONS = ["locked", "robot_check"] as const;
export type BanReason = (typeof BAN_REASONS)[number];

/**
 * One airline account the worker searches with, as the website sees it. The
 * password stays on the worker computer (encrypted) and is never sent back.
 */
export interface AwardAccount {
  id: Id;
  /** A name the team chose, e.g. "Test account 1". */
  label: string;
  /** Enough of the member number or email to recognise it, e.g. "••••4821". */
  memberHint: string;
  state: AwardAccountState;
  /** The airline's own words when it refused the password or asked for a code. */
  signInMessage: string | null;
  bannedReason: BanReason | null;
  bannedAt: IsoDateTime | null;
  /** The airline's own words when it banned the account, when there were any. */
  bannedMessage: string | null;
  signedInAt: IsoDateTime | null;
  lastSearchAt: IsoDateTime | null;
  /** Searches since midnight on the worker computer. */
  searchesToday: number;
  createdAt: IsoDateTime;
}

/** The airline refused the worker computer itself, so every account on it is stuck. */
export interface MachineBlock {
  since: IsoDateTime;
  detail: string;
}

/** Everything the admin panel shows about the worker. */
export interface AwardWorkerStatus {
  accounts: AwardAccount[];
  machineBlock: MachineBlock | null;
  /** The most searches one account runs per day. */
  dailyLimit: number;
}

/**
 * Why a search returned no options.
 * - worker_offline:  the website could not reach the worker program
 * - no_account:      no account is ready, unbanned and under its daily limit
 * - machine_blocked: the airline refused the worker computer
 * - sign_in_failed:  the airline refused the account's number or password
 * - needs_code:      the airline asked for a verification code before signing in
 * - banned:          the airline banned the account during this search
 * - timeout:         the results page did not finish in time
 * - unreadable:      the page loaded but its results could not be read
 */
export const SEARCH_FAILURES = [
  "worker_offline",
  "no_account",
  "machine_blocked",
  "sign_in_failed",
  "needs_code",
  "banned",
  "timeout",
  "unreadable",
] as const;
export type SearchFailure = (typeof SEARCH_FAILURES)[number];

/** The answer to one flight's search. */
export type AwardSearchResult =
  | {
      ok: true;
      accountId: Id;
      accountLabel: string;
      options: AwardOption[];
      searchedAt: IsoDateTime;
    }
  | {
      ok: false;
      reason: SearchFailure;
      accountId: Id | null;
      accountLabel: string | null;
      detail: string | null;
    };

/** True when the account can run a search now (it may still have to wait its turn). */
export function canSearchWith(account: AwardAccount, dailyLimit: number): boolean {
  return account.state === "ready" && account.searchesToday < dailyLimit;
}

/** The accounts the airline banned, for the admin alert. */
export function bannedAccounts(status: AwardWorkerStatus): AwardAccount[] {
  return status.accounts.filter((account) => account.state === "banned");
}

/** What an admin types to add an account or change its password. */
export interface AwardAccountInput {
  label: string;
  /** The airline member number or the email of the account. */
  memberId: string;
  password: string;
}

export const MAX_ACCOUNT_LABEL_LENGTH = 60;
export const MAX_MEMBER_ID_LENGTH = 80;
export const MAX_PASSWORD_LENGTH = 128;

/** "12345678" becomes "••••5678"; "sam@example.com" becomes "s•••@example.com". */
export function memberHint(memberId: string): string {
  const trimmed = memberId.trim();
  const at = trimmed.indexOf("@");
  if (at > 0) return `${trimmed.charAt(0)}•••${trimmed.slice(at)}`;
  return `••••${trimmed.slice(-4)}`;
}

/** Airlines whose award search the worker can run (by `Airline.code`). */
const LIVE_SEARCH_AIRLINES: ReadonlySet<string> = new Set(["united"]);

export function hasLiveSearch(airlineCode: string): boolean {
  return LIVE_SEARCH_AIRLINES.has(airlineCode);
}

/** What the website learns about the worker: its status, or that it could not be reached. */
export type LiveSearchStatus = { online: true; worker: AwardWorkerStatus } | { online: false };
