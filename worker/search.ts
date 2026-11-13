/**
 * Runs everything that uses an account's Chrome window, one job at a time:
 * member searches (each with the ready account that searched longest ago)
 * and sign-in checks (after an account is added or its password changes).
 *
 * When United shows its sign-in box instead of flights, the worker signs in
 * with the saved number and password and searches again. What United does
 * to the account is recorded:
 *
 *  - asks for a code      → "needs code": the window waits for an admin to type it in
 *  - refuses the password → "needs password"
 *  - bans it              → red; never used again until an admin clears it; the others keep searching
 *  - refuses the computer → recorded for the admin panel; searches keep trying, and the
 *                           record clears as soon as a search gets through
 */
import type { AwardAccount, AwardSearchResult, SearchFailure } from "../src/core/award-search";
import type { LegQuery } from "../src/core/types";
import {
  countSearch,
  credentialsOf,
  findAccount,
  machineBlock,
  markBanned,
  pickAccount,
  setMachineBlock,
  setState,
} from "./accounts";
import { firstPage, openAccountWindow } from "./browser";
import { holdForCode, takeCodeRequest } from "./code-requests";
import { WORKER_CONFIG } from "./config";
import { searchOnResultsPage, type PageVerdict } from "./united/page-verdict";
import { readFlights } from "./united/read-flights";
import { signInOnPage, submitCodeOnPage, type SignInOutcome } from "./united/sign-in-form";

type VisitResult =
  | Exclude<PageVerdict, { kind: "signed_out" }>
  | { kind: "needs_code"; message: string }
  | { kind: "sign_in_failed"; message: string };

const SAMPLE_DAYS_AHEAD = 30;
/** How often a search may move on to another account after a sign-in problem. */
const SIGN_IN_RETRIES = 1;

let queue: Promise<unknown> = Promise.resolve();
let busyAccountId: string | null = null;

/** True while a job is using this account's window. */
export function isBusy(accountId: string): boolean {
  return busyAccountId === accountId;
}

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

/** A flight used only to check that an account can sign in and see award prices. */
function sampleFlight(): LegQuery {
  const day = new Date(Date.now() + SAMPLE_DAYS_AHEAD * 24 * 60 * 60 * 1000);
  return {
    origin: "SFO",
    destination: "EWR",
    date: day.toLocaleDateString("en-CA"),
    cabin: "economy",
    passengers: 1,
  };
}

/** Keeps a pause between two jobs of the same account. */
async function waitForTurn(account: AwardAccount): Promise<void> {
  if (!account.lastSearchAt) return;
  const wait = Date.parse(account.lastSearchAt) + WORKER_CONFIG.gapMs - Date.now();
  if (wait > 0) await sleep(wait);
}

/**
 * Records a sign-in outcome on the account. Returns null when the account is
 * signed in, otherwise what the job should report.
 */
async function recordSignIn(
  accountId: string,
  outcome: SignInOutcome,
): Promise<VisitResult | null> {
  switch (outcome.kind) {
    case "signed_in":
      await setState(accountId, "ready");
      return null;
    case "blocked":
      // A refusal of the computer is not the account's fault; a ban is recorded by the caller.
      await setState(accountId, "ready");
      return outcome.verdict;
    case "code_needed":
      await setState(accountId, "needs_code", outcome.message || null);
      return { kind: "needs_code", message: outcome.message };
    case "refused":
      await setState(accountId, "needs_password", outcome.message || null);
      return { kind: "sign_in_failed", message: outcome.message };
    case "unclear": {
      const message = outcome.message || "Signing in to United did not finish.";
      await setState(accountId, "needs_password", message);
      return { kind: "sign_in_failed", message };
    }
  }
}

/** Opens United's results page for the flight in the account's window, signing in when asked. */
async function visit(account: AwardAccount, leg: LegQuery): Promise<VisitResult> {
  busyAccountId = account.id;
  const context = await openAccountWindow(account.id);
  let keepOpen = false;
  try {
    const page = await firstPage(context);
    const first = await searchOnResultsPage(page, leg, WORKER_CONFIG.searchTimeoutMs);
    if (first.kind !== "signed_out") return first;

    const credentials = credentialsOf(account.id);
    if (credentials === null) {
      const message = "No password is saved for this account.";
      await setState(account.id, "needs_password", message);
      return { kind: "sign_in_failed", message };
    }
    await setState(account.id, "signing_in");
    const outcome = await signInOnPage(page, credentials);
    if (outcome.kind === "code_needed") {
      keepOpen = true;
      holdForCode(account.id, context, page);
    }
    const problem = await recordSignIn(account.id, outcome);
    if (problem) return problem;

    const second = await searchOnResultsPage(page, leg, WORKER_CONFIG.searchTimeoutMs);
    if (second.kind !== "signed_out") return second;
    const message = "United did not keep the account signed in.";
    await setState(account.id, "needs_password", message);
    return { kind: "sign_in_failed", message };
  } finally {
    busyAccountId = null;
    if (!keepOpen) await context.close().catch(() => undefined);
  }
}

/** Records a ban or a refusal of the computer; true when the result was one. */
async function recordBlock(account: AwardAccount, result: VisitResult): Promise<boolean> {
  if (result.kind === "banned") {
    await markBanned(account.id, result.reason, result.message || null);
    return true;
  }
  if (result.kind === "machine_blocked") {
    await setMachineBlock({ since: new Date().toISOString(), detail: result.detail });
    return true;
  }
  return false;
}

async function searchOnce(leg: LegQuery, retriesLeft: number): Promise<AwardSearchResult> {
  const account = pickAccount();
  if (!account) return failure("no_account", null, null);

  await waitForTurn(account);
  await countSearch(account.id);
  const result = await visit(account, leg);
  await recordBlock(account, result);

  switch (result.kind) {
    case "flights": {
      if (machineBlock()) await setMachineBlock(null);
      const options = readFlights(result.payloads, leg);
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
    case "needs_code":
    case "sign_in_failed":
      // Another ready account may still search this flight.
      if (retriesLeft > 0) return searchOnce(leg, retriesLeft - 1);
      return failure(result.kind, account, result.message || null);
    case "banned":
      return failure("banned", account, result.message || null);
    case "machine_blocked":
      return failure("machine_blocked", account, result.detail);
    case "timeout":
      return failure("timeout", account, result.detail);
  }
}

export function searchLeg(leg: LegQuery): Promise<AwardSearchResult> {
  return enqueue(() => searchOnce(leg, SIGN_IN_RETRIES));
}

/** Signs the account in (when needed) on a sample flight, so the admin sees at once whether it works. */
export function checkAccount(accountId: string): Promise<void> {
  return enqueue(async () => {
    const account = findAccount(accountId);
    if (!account || account.state === "banned") return;
    await waitForTurn(account);
    await setState(accountId, "signing_in");
    const result = await visit(account, sampleFlight());
    if (await recordBlock(account, result)) return;
    if (result.kind === "flights") {
      if (machineBlock()) await setMachineBlock(null);
      await setState(accountId, "ready");
    } else if (result.kind === "timeout") {
      await setState(accountId, "ready", result.detail);
    }
  });
}

/** Types the code an admin received; the account's window was waiting on United's code page. */
export async function submitCode(accountId: string, code: string): Promise<boolean> {
  const request = takeCodeRequest(accountId);
  if (!request) return false;
  await setState(accountId, "signing_in");
  let keepOpen = false;
  try {
    const outcome = await submitCodeOnPage(request.page, code);
    if (outcome.kind === "code_needed") {
      keepOpen = true;
      holdForCode(accountId, request.context, request.page);
    }
    const problem = await recordSignIn(accountId, outcome);
    const account = findAccount(accountId);
    if (problem && account) await recordBlock(account, problem);
    return true;
  } finally {
    if (!keepOpen) await request.context.close().catch(() => undefined);
  }
}
