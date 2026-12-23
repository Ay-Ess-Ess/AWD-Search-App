/**
 * Runs the searches one at a time, each with the signed-in account (of the
 * search's airline) that searched longest ago. A search uses the account's open
 * window and tab: it only changes the search there (through the airline's
 * connector), and the window stays open for the next one.
 *
 * The worker runs every airline. Which airline a search is for comes in with the
 * request (`airlineCode`); the account is picked from that airline's accounts
 * and driven through that airline's connector (see worker/connectors).
 *
 * When no account of the airline is signed in but one has a saved sign-in, the
 * worker signs it in by itself first, so nobody has to press "Sign in" before a
 * search — see autoSignInForSearch in ./sign-in.
 *
 * What the airline does to the account is recorded:
 *  - signs it out         → "needs sign-in": the worker signs it in again by itself when a
 *                           saved sign-in allows it, and the search moves on to the next
 *                           signed-in account of the airline once
 *  - bans it              → red; never used again until an admin clears it; the others keep searching
 *  - refuses the computer → recorded for the admin panel; searches keep trying, and the
 *                           record clears as soon as a search gets through
 */
import type { Page } from "@playwright/test";
import type { AwardAccount, AwardSearchResult, SearchFailure } from "../src/core/award-search";
import type { LegQuery } from "../src/core/types";
import {
  countSearch,
  machineBlock,
  markBanned,
  maxConcurrentSearches,
  maxSearchesPerAccount,
  pickAccount,
  readyCount,
  setMachineBlock,
  setState,
} from "./accounts";
import { WORKER_CONFIG } from "./config";
import { connectorFor, type AirlineConnector } from "./connectors";
import type { PageVerdict } from "./connectors/types";
import { keepOpen, leaseTab, releaseTab } from "./sessions";
import { autoSignInForSearch, maybeAutoSignIn, signInAgainForSearch } from "./sign-in";
import { sleep } from "./util";

/** How often a search may move on to another account after a sign-out. */
const SIGN_OUT_RETRIES = 1;

// The search computer runs several windows at once, and one account's window can
// run several searches at once — each in its own tab — up to the admin's
// per-account cap, with no more than the window cap running together.
// `activeByAccount` counts the searches running on each account (0 = idle, so the
// key is dropped); `activeCount` is how many run in all; `waiters` are searches
// holding on for a free slot.
const activeByAccount = new Map<string, number>();
let activeCount = 0;
interface Waiter {
  airlineCode: string;
  resolve: (account: AwardAccount | null) => void;
}
const waiters: Waiter[] = [];

/** True while at least one search is using this account's window. */
export function isBusy(accountId: string): boolean {
  return (activeByAccount.get(accountId) ?? 0) > 0;
}

/** Accounts already running a search, so a search prefers a fresh account to them. */
function activeAccounts(): Set<string> {
  return new Set(activeByAccount.keys());
}

/** Accounts already at the per-account cap, so no more tabs may open on them now. */
function accountsAtCap(): Set<string> {
  const cap = maxSearchesPerAccount();
  const full = new Set<string>();
  for (const [id, count] of activeByAccount) if (count >= cap) full.add(id);
  return full;
}

/**
 * Picks a ready account for a search and reserves a tab on it; null if none is
 * free now. It prefers an account with no search running (spreading searches
 * across accounts is less bot-like and lighter on the computer) and only opens an
 * extra tab on a busy account when no idle account of the airline is free.
 */
function reserve(airlineCode: string): AwardAccount | null {
  const account =
    pickAccount(airlineCode, activeAccounts()) ?? pickAccount(airlineCode, accountsAtCap());
  if (!account) return null;
  activeByAccount.set(account.id, (activeByAccount.get(account.id) ?? 0) + 1);
  activeCount += 1;
  return account;
}

/** Frees a search's tab afterwards and hands the window (and slot) on. */
function release(accountId: string): void {
  const remaining = (activeByAccount.get(accountId) ?? 1) - 1;
  if (remaining > 0) activeByAccount.set(accountId, remaining);
  else activeByAccount.delete(accountId);
  activeCount -= 1;
  pump();
}

/** Gives freed windows and slots to the searches waiting for them, oldest first. */
function pump(): void {
  // Give up on any waiter whose airline has no ready account left to wait for
  // (its only windows were signed out or banned while it waited).
  for (let i = waiters.length - 1; i >= 0; i -= 1) {
    if (readyCount(waiters[i].airlineCode) === 0) waiters.splice(i, 1)[0].resolve(null);
  }
  for (let i = 0; i < waiters.length && activeCount < maxConcurrentSearches(); ) {
    const account = reserve(waiters[i].airlineCode);
    if (account) waiters.splice(i, 1)[0].resolve(account);
    else i += 1;
  }
}

/**
 * Waits for a free, ready window of the airline, respecting the window cap, and
 * returns the account to search with. Null when the airline has no ready account
 * at all, so there is nothing to wait for. Whenever this waits, at least one
 * search is running, so a release — and another pump — is always on the way.
 */
function acquire(airlineCode: string): Promise<AwardAccount | null> {
  if (activeCount < maxConcurrentSearches()) {
    const account = reserve(airlineCode);
    if (account) return Promise.resolve(account);
  }
  if (readyCount(airlineCode) === 0) return Promise.resolve(null);
  return new Promise((resolve) => waiters.push({ airlineCode, resolve }));
}

function failure(
  reason: SearchFailure,
  account: AwardAccount | null,
  detail: string | null,
): AwardSearchResult {
  return {
    ok: false,
    reason,
    accountId: account?.id ?? null,
    accountLabel: account?.label ?? null,
    detail,
  };
}

/** Keeps a randomized pause between two searches of the same account. */
async function waitForTurn(account: AwardAccount): Promise<void> {
  if (!account.lastSearchAt) return;
  const jitter = WORKER_CONFIG.jitterMs > 0 ? Math.random() * WORKER_CONFIG.jitterMs : 0;
  const wait = Date.parse(account.lastSearchAt) + WORKER_CONFIG.gapMs + jitter - Date.now();
  if (wait > 0) await sleep(wait);
}

/** Changes the search in the account's tab and reads what the airline answered. */
async function searchInTab(
  account: AwardAccount,
  connector: AirlineConnector,
  leg: LegQuery,
): Promise<PageVerdict> {
  let page: Page | null = null;
  try {
    page = await leaseTab(account.id);
    const verdict = await connector.searchOnResultsPage(page, leg, WORKER_CONFIG.searchTimeoutMs);
    keepOpen(account.id);
    return verdict;
  } catch (error) {
    // The window was closed by hand in the middle of the search, for example.
    const detail = error instanceof Error ? error.message.split("\n")[0] : String(error);
    return { kind: "timeout", detail };
  } finally {
    if (page) releaseTab(account.id, page);
  }
}

/** One attempt: on the signed-out verdict the account is freed and left needing sign-in. */
type AttemptOutcome =
  | { kind: "result"; result: AwardSearchResult }
  | { kind: "none" }
  | { kind: "signed_out"; account: AwardAccount };

/** Waits for a window, runs one search on it, and frees the window whatever happens. */
async function runOnce(
  airlineCode: string,
  connector: AirlineConnector,
  leg: LegQuery,
): Promise<AttemptOutcome> {
  const account = await acquire(airlineCode);
  if (!account) return { kind: "none" };
  try {
    await waitForTurn(account);
    await countSearch(account.id);
    const verdict = await searchInTab(account, connector, leg);

    switch (verdict.kind) {
      case "flights": {
        if (machineBlock()) await setMachineBlock(null);
        const options = connector.readFlights(verdict.payloads, leg);
        if (!options) {
          return {
            kind: "result",
            result: failure(
              "unreadable",
              account,
              "The airline answered, but its results could not be read.",
            ),
          };
        }
        return {
          kind: "result",
          result: {
            ok: true,
            accountId: account.id,
            accountLabel: account.label,
            options,
            searchedAt: new Date().toISOString(),
          },
        };
      }
      case "signed_out":
        await setState(account.id, "needs_sign_in", "The airline signed the account out.");
        return { kind: "signed_out", account };
      case "banned":
        await markBanned(account.id, verdict.reason, verdict.message || null);
        return { kind: "result", result: failure("banned", account, verdict.message || null) };
      case "machine_blocked":
        await setMachineBlock({ since: new Date().toISOString(), detail: verdict.detail });
        return { kind: "result", result: failure("machine_blocked", account, verdict.detail) };
      case "timeout":
        return { kind: "result", result: failure("timeout", account, verdict.detail) };
    }
  } finally {
    release(account.id);
  }
}

async function searchOnce(
  airlineCode: string,
  leg: LegQuery,
  retriesLeft: number,
): Promise<AwardSearchResult> {
  const connector = connectorFor(airlineCode);
  if (!connector) return failure("no_account", null, null);

  const outcome = await runOnce(airlineCode, connector, leg);
  if (outcome.kind === "result") return outcome.result;
  if (outcome.kind === "none") return failure("no_account", null, null);

  // The airline had signed the account out: its window is freed and it is marked
  // "needs sign-in" already.
  const { account } = outcome;
  if (retriesLeft > 0) {
    // Another account of this airline may already be signed in — try it right
    // away. Otherwise sign this one back in (the airline drops the session on
    // its own) and search again with the fresh session, so a stale sign-out
    // does not cost the search its result.
    if (pickAccount(airlineCode, accountsAtCap()) || (await signInAgainForSearch(account.id))) {
      return searchOnce(airlineCode, leg, retriesLeft - 1);
    }
  }
  // Could not search again now: recover in the background for the next search.
  void maybeAutoSignIn(account.id);
  return failure("signed_out", account, null);
}

async function runSearch(airlineCode: string, leg: LegQuery): Promise<AwardSearchResult> {
  // Nobody of this airline signed in? Sign in one of its accounts with a saved
  // sign-in first, by itself, so a search does not need a person to press
  // "Sign in" beforehand.
  if (readyCount(airlineCode) === 0) await autoSignInForSearch(airlineCode);
  return searchOnce(airlineCode, leg, SIGN_OUT_RETRIES);
}

/**
 * Searches one flight. Searches on different accounts (and so on different
 * airlines) run at the same time, up to the admin's window cap; two searches
 * that would use the same account wait their turn, so one window is never driven
 * by two searches at once.
 */
export function searchLeg(airlineCode: string, leg: LegQuery): Promise<AwardSearchResult> {
  return runSearch(airlineCode, leg);
}
