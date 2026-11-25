/**
 * Runs the searches one at a time, each with the signed-in account that
 * searched longest ago. A search uses the account's open window and tab:
 * it only changes the search there (opening the results address of the new
 * flight), and the window stays open for the next one.
 *
 * When no account is signed in but one has a saved sign-in, the worker signs it
 * in by itself first (typing the saved email and password), so nobody has to
 * press "Sign in" before a search — see autoSignInForSearch in ./sign-in.
 *
 * What United does to the account is recorded:
 *  - signs it out         → "needs sign-in": the worker signs it in again by itself when a
 *                           saved sign-in allows it, and the search moves on to the next
 *                           signed-in account once
 *  - bans it              → red; never used again until an admin clears it; the others keep searching
 *  - refuses the computer → recorded for the admin panel; searches keep trying, and the
 *                           record clears as soon as a search gets through
 */
import type { AwardAccount, AwardSearchResult, SearchFailure } from "../src/core/award-search";
import type { LegQuery } from "../src/core/types";
import {
  countSearch,
  machineBlock,
  markBanned,
  pickAccount,
  setMachineBlock,
  setState,
} from "./accounts";
import { WORKER_CONFIG } from "./config";
import { keepOpen, tabFor } from "./sessions";
import { autoSignInForSearch, maybeAutoSignIn, signInAgainForSearch } from "./sign-in";
import { searchOnResultsPage, sleep, type PageVerdict } from "./united/page-verdict";
import { readFlights } from "./united/read-flights";

/** How often a search may move on to another account after a sign-out. */
const SIGN_OUT_RETRIES = 1;

let queue: Promise<unknown> = Promise.resolve();
let busyAccountId: string | null = null;

/** True while a search is using this account's tab. */
export function isBusy(accountId: string): boolean {
  return busyAccountId === accountId;
}

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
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

/** Changes the search in the account's tab and reads what United answered. */
async function searchInTab(account: AwardAccount, leg: LegQuery): Promise<PageVerdict> {
  busyAccountId = account.id;
  try {
    const page = await tabFor(account.id);
    const verdict = await searchOnResultsPage(page, leg, WORKER_CONFIG.searchTimeoutMs);
    keepOpen(account.id);
    return verdict;
  } catch (error) {
    // The window was closed by hand in the middle of the search, for example.
    const detail = error instanceof Error ? error.message.split("\n")[0] : String(error);
    return { kind: "timeout", detail };
  } finally {
    busyAccountId = null;
  }
}

async function searchOnce(leg: LegQuery, retriesLeft: number): Promise<AwardSearchResult> {
  const account = pickAccount();
  if (!account) return failure("no_account", null, null);

  await waitForTurn(account);
  await countSearch(account.id);
  const verdict = await searchInTab(account, leg);

  switch (verdict.kind) {
    case "flights": {
      if (machineBlock()) await setMachineBlock(null);
      const options = readFlights(verdict.payloads, leg);
      if (!options) {
        return failure(
          "unreadable",
          account,
          "United answered, but its results could not be read.",
        );
      }
      return {
        ok: true,
        accountId: account.id,
        accountLabel: account.label,
        options,
        searchedAt: new Date().toISOString(),
      };
    }
    case "signed_out": {
      await setState(account.id, "needs_sign_in", "United signed the account out.");
      if (retriesLeft > 0) {
        // Another account may already be signed in — try it right away.
        // Otherwise sign this one back in (United drops the session on its own)
        // and search again with the fresh session, so a stale sign-out does not
        // cost the search its result.
        if (pickAccount() || (await signInAgainForSearch(account.id))) {
          return searchOnce(leg, retriesLeft - 1);
        }
      }
      // Could not search again now: recover in the background for the next search.
      void maybeAutoSignIn(account.id);
      return failure("signed_out", account, null);
    }
    case "banned":
      await markBanned(account.id, verdict.reason, verdict.message || null);
      return failure("banned", account, verdict.message || null);
    case "machine_blocked":
      await setMachineBlock({ since: new Date().toISOString(), detail: verdict.detail });
      return failure("machine_blocked", account, verdict.detail);
    case "timeout":
      return failure("timeout", account, verdict.detail);
  }
}

async function runSearch(leg: LegQuery): Promise<AwardSearchResult> {
  // Nobody signed in? Sign in an account with a saved sign-in first, by itself,
  // so a search does not need a person to press "Sign in" beforehand.
  if (!pickAccount()) await autoSignInForSearch();
  return searchOnce(leg, SIGN_OUT_RETRIES);
}

export function searchLeg(leg: LegQuery): Promise<AwardSearchResult> {
  return enqueue(() => runSearch(leg));
}
