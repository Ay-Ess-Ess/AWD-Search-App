/**
 * Live award search: the shapes shared by the search worker (a program on a
 * home computer that keeps one real Chrome window per airline account) and
 * the website (which asks the worker for results and shows the accounts in
 * the admin panel).
 *
 * Types and pure helpers only, like everything in src/core.
 */
import type { AwardOption, Id, IsoDateTime } from "./types";

/**
 * - needs_sign_in: nobody is signed in to the account's window; a person signs in by hand once
 * - signing_in:    the window is open on the worker computer, waiting for that person
 * - ready:         signed in; searches use the account's window
 * - banned:        the airline locked it or treated it as a robot; never used again until an admin clears it
 */
export const AWARD_ACCOUNT_STATES = ["needs_sign_in", "signing_in", "ready", "banned"] as const;
export type AwardAccountState = (typeof AWARD_ACCOUNT_STATES)[number];

/**
 * - locked:      the airline says the account is locked, suspended or closed
 * - robot_check: the airline asked this account to prove it is a person
 */
export const BAN_REASONS = ["locked", "robot_check"] as const;
export type BanReason = (typeof BAN_REASONS)[number];

/** One airline account the worker searches with, as the website sees it. No password is ever stored. */
export interface AwardAccount {
  id: Id;
  /** A name the team chose, e.g. "Test account 1". */
  label: string;
  state: AwardAccountState;
  /** The airline's own words when something went wrong while signing in. */
  signInMessage: string | null;
  bannedReason: BanReason | null;
  bannedAt: IsoDateTime | null;
  /** The airline's own words when it banned the account, when there were any. */
  bannedMessage: string | null;
  signedInAt: IsoDateTime | null;
  lastSearchAt: IsoDateTime | null;
  /** Searches since midnight on the worker computer. */
  searchesToday: number;
  /** When the open window closes if no search uses it; null when no window is open. */
  windowClosesAt: IsoDateTime | null;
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
  /** How long a window stays open without searches, in minutes. */
  idleMinutes: number;
}

/**
 * Why a search returned no options.
 * - worker_offline:  the website could not reach the worker program
 * - no_account:      no account is signed in, unbanned and under its daily limit
 * - machine_blocked: the airline refused the worker computer
 * - signed_out:      the airline signed the account out; a person has to sign in again
 * - banned:          the airline banned the account during this search
 * - timeout:         the results page did not finish in time
 * - unreadable:      the page loaded but its results could not be read
 */
export const SEARCH_FAILURES = [
  "worker_offline",
  "no_account",
  "machine_blocked",
  "signed_out",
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

export const MAX_ACCOUNT_LABEL_LENGTH = 60;

/** True when the account can run a search now (it may still have to wait its turn). */
export function canSearchWith(account: AwardAccount, dailyLimit: number): boolean {
  return account.state === "ready" && account.searchesToday < dailyLimit;
}

/** The accounts the airline banned, for the admin alert. */
export function bannedAccounts(status: AwardWorkerStatus): AwardAccount[] {
  return status.accounts.filter((account) => account.state === "banned");
}

/** Airlines whose award search the worker can run (by `Airline.code`). */
const LIVE_SEARCH_AIRLINES: ReadonlySet<string> = new Set(["united"]);

export function hasLiveSearch(airlineCode: string): boolean {
  return LIVE_SEARCH_AIRLINES.has(airlineCode);
}

/** What the website learns about the worker: its status, or that it could not be reached. */
export type LiveSearchStatus = { online: true; worker: AwardWorkerStatus } | { online: false };
