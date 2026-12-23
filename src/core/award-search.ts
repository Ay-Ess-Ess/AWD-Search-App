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
 * - needs_sign_in:  nobody is signed in to the account's window; it needs a sign-in
 * - signing_in:     the worker is signing in (typing the saved email and password)
 * - awaiting_code:  United asked for a one-time code; someone enters it in the admin panel
 * - ready:          signed in; searches use the account's window
 * - banned:         the airline locked it or treated it as a robot; never used again until an admin clears it
 */
export const AWARD_ACCOUNT_STATES = [
  "needs_sign_in",
  "signing_in",
  "awaiting_code",
  "ready",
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
 * One airline account the worker searches with, as the website sees it. A
 * password is only stored when the team sets up hands-free sign-in, and even
 * then it stays encrypted in the database and never reaches the browser; here
 * only `credentialEmail` says whether a saved sign-in exists.
 */
export interface AwardAccount {
  id: Id;
  /** A name the team chose, e.g. "Test account 1". */
  label: string;
  /**
   * The airline this account is for, by `Airline.code` (e.g. "united"). Only
   * airlines with live search (see `hasLiveSearch`) can sign in and search;
   * accounts for other airlines are kept for when their connector is built.
   */
  airlineCode: string;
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
  /** True when the account's browser window is open on the worker right now. */
  windowOpen: boolean;
  /** When the open window closes if no search uses it; null when no window is open. */
  windowClosesAt: IsoDateTime | null;
  createdAt: IsoDateTime;
  /**
   * The saved email for hands-free sign-in, when one is stored for this
   * account; null when there is none. The website's server adds it; the worker
   * leaves it undefined.
   */
  credentialEmail?: string | null;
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
  /** How long a window stays open without a search before it closes, in minutes. */
  idleMinutes: number;
  /** How many account windows may run a search at the same time (the admin sets this). */
  maxConcurrentSearches: number;
  /** How many searches one account may run at once, each in its own tab (admin-set). */
  maxSearchesPerAccount: number;
}

/**
 * Why a search returned no options.
 * - worker_offline:  the website could not reach the worker program
 * - no_account:      no account is signed in and ready to search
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

/**
 * How many account windows may run a search at the same time, worker-wide (the
 * admin sets it in Admin → Accounts). One window still runs one search at a
 * time, so the real limit is the smaller of this and the number of ready
 * accounts; raising it only helps when several accounts (or airlines) can search
 * at once. The default is deliberately generous — the account count is the usual
 * brake.
 */
export const MIN_CONCURRENT_SEARCHES = 1;
export const MAX_CONCURRENT_SEARCHES = 20;
export const DEFAULT_CONCURRENT_SEARCHES = 10;

/**
 * How many searches ONE account may run at the same time, each in its own tab of
 * that account's window (they share the one sign-in). 1 keeps the old
 * one-search-at-a-time behaviour; above 1 lets a round trip search both legs
 * together on a single account. Kept small on purpose: parallel requests from one
 * loyalty session are more bot-like and heavier on the search computer, so the
 * scheduler still prefers to spread searches across different accounts first and
 * only opens an extra tab when no other account is free.
 */
export const MIN_SEARCHES_PER_ACCOUNT = 1;
export const MAX_SEARCHES_PER_ACCOUNT = 4;
export const DEFAULT_SEARCHES_PER_ACCOUNT = 2;

/** True when the account can run a search now (it may still have to wait its turn). */
export function canSearchWith(account: AwardAccount): boolean {
  return account.state === "ready";
}

/** The accounts the airline banned, for the admin alert. */
export function bannedAccounts(status: AwardWorkerStatus): AwardAccount[] {
  return status.accounts.filter((account) => account.state === "banned");
}

/** The accounts stalled on United's one-time-code screen, for the admin alert. */
export function accountsAwaitingCode(status: AwardWorkerStatus): AwardAccount[] {
  return status.accounts.filter((account) => account.state === "awaiting_code");
}

/**
 * Airlines whose award search the worker can run (by `Airline.code`). An airline
 * joins the live-search rotation by adding its own line here once its connector
 * is ready — one line per airline so separate work does not clash.
 */
const LIVE_SEARCH_AIRLINES: ReadonlySet<string> = new Set([
  "united",
  "qatar",
  "aircanada",
  "klm",
]);

export function hasLiveSearch(airlineCode: string): boolean {
  return LIVE_SEARCH_AIRLINES.has(airlineCode);
}

/** What the website learns about the worker: its status, or that it could not be reached. */
export type LiveSearchStatus = { online: true; worker: AwardWorkerStatus } | { online: false };
