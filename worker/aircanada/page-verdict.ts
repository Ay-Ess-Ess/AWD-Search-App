/**
 * Opens Air Canada's award results for one flight in an account's window and
 * decides what Air Canada answered: flights, "please sign in", a ban of the
 * account, or a refusal of this whole computer.
 *
 * ⚠️ SPECULATIVE. Aeroplan's award search is a login-gated single-page app with
 * no confirmed deep-link, so the words and selectors below are best guesses and
 * must be checked against a real screen. The search navigates to the award-search
 * entry and, best-effort, nudges the form to run; whatever JSON Air Canada
 * returns is captured. Until the reader is built from a real capture, no flights
 * are recognized, so a search fails safe (timeout) rather than inventing a
 * result. Mirrors worker/united/page-verdict.ts.
 */
import type { Page } from "@playwright/test";
import { airCanada } from "../../src/core/airlines/air-canada";
import type { LegQuery } from "../../src/core/types";
import type { PageVerdict, SignInBlock } from "../connectors/types";
import { moveMouseRandom, scrollHuman } from "../human";
import { quote, sleep } from "../util";
import { flightCount, listenForFlightData } from "./flight-data";

const POLL_MS = 750;
/** The sign-in box may flash for a moment while Air Canada checks the session. */
const SIGN_IN_GRACE_MS = 5_000;
/** Once flights are in, wait this long with no change (and no pending calls) before returning. */
const RESULTS_SETTLE_MS = 2_500;
/** How long to keep waiting for a real flight list before calling the day empty. */
const RESULTS_GRACE_MS = 15_000;
const MAX_TEXT = 30_000;

/** Akamai-style edge refusal of the computer (Air Canada fronts with Akamai). UNCONFIRMED. */
const ACCESS_DENIED = /access denied[\s\S]{0,400}reference\s*#/i;
const REFUSED_CONNECTION = /ERR_HTTP2_PROTOCOL_ERROR|ERR_EMPTY_RESPONSE|ERR_CONNECTION_RESET/;
const LOCKED =
  /\b(aeroplan|account|membership)\b[^.]{0,80}\b(locked|suspended|blocked|closed|deactivated|disabled)\b/i;
const ROBOT_CHECK =
  /verify (that )?you('| a)re (a )?human|are you a robot|press (&|and) hold|unusual (activity|traffic)|automated (requests|access|queries)/i;
const CHALLENGE_FRAME = 'iframe[src*="captcha" i], iframe[title*="challenge" i]';
/** Aeroplan's "you must be signed in" prompt. UNCONFIRMED wording. */
const SIGN_IN_BOX =
  /sign ?in to (your )?(aeroplan|air canada)|log ?in to (continue|book|redeem|see|view)|please (sign|log) ?in|enter your aeroplan/i;
/** Air Canada's generic error when its protection refuses the automated browser. UNCONFIRMED. */
export const GENERIC_ERROR = /something went wrong|unable to (complete|process) your request/i;

export async function pageText(page: Page): Promise<string> {
  const text = await page
    .locator("body")
    .innerText({ timeout: 2_000 })
    .catch(() => "");
  return text.slice(0, MAX_TEXT);
}

export async function signInBoxVisible(page: Page): Promise<boolean> {
  return page
    .getByText(SIGN_IN_BOX)
    .first()
    .isVisible()
    .catch(() => false);
}

async function challengeShown(page: Page): Promise<boolean> {
  return (
    (await page
      .locator(CHALLENGE_FRAME)
      .count()
      .catch(() => 0)) > 0
  );
}

/** A ban of the account or a refusal of the computer, when the page shows one. */
export async function blockOnPage(page: Page, text: string): Promise<SignInBlock | null> {
  if (ACCESS_DENIED.test(text)) {
    return { kind: "machine_blocked", detail: quote(text, ACCESS_DENIED) };
  }
  if (LOCKED.test(text)) {
    return { kind: "banned", reason: "locked", message: quote(text, LOCKED) };
  }
  if (ROBOT_CHECK.test(text) || (await challengeShown(page))) {
    const message = quote(text, ROBOT_CHECK) || "Air Canada showed a robot check.";
    return { kind: "banned", reason: "robot_check", message };
  }
  return null;
}

/** Reads the page once; null means "nothing decided yet". */
async function inspect(page: Page, elapsedMs: number): Promise<PageVerdict | null> {
  const text = await pageText(page);
  const block = await blockOnPage(page, text);
  if (block) return block;
  if (elapsedMs < SIGN_IN_GRACE_MS) return null;
  if (await signInBoxVisible(page)) return { kind: "signed_out" };
  if (GENERIC_ERROR.test(text)) {
    return { kind: "machine_blocked", detail: quote(text, GENERIC_ERROR) };
  }
  return null;
}

/**
 * Best-effort nudge so the award search actually runs when the entry page only
 * shows the form. Clicks a plausible search button once. UNCONFIRMED selectors —
 * never throws, and the capture corrects them.
 */
async function nudgeSearch(page: Page): Promise<void> {
  const button = page
    .getByRole("button", { name: /search|find flights|show flights|continue|book with points/i })
    .first();
  await button.click({ timeout: 2_000 }).catch(() => undefined);
}

export async function searchOnResultsPage(
  page: Page,
  leg: LegQuery,
  timeoutMs: number,
): Promise<PageVerdict> {
  const listener = listenForFlightData(page, `${leg.origin}-${leg.destination}-${leg.date}`);
  const started = Date.now();
  try {
    let status: number | null = null;
    try {
      const response = await page.goto(airCanada.buildSearchUrl(leg), {
        waitUntil: "domcontentloaded",
        timeout: timeoutMs,
      });
      status = response?.status() ?? null;
    } catch (error) {
      const detail = error instanceof Error ? error.message.split("\n")[0] : String(error);
      return REFUSED_CONNECTION.test(detail)
        ? { kind: "machine_blocked", detail }
        : { kind: "timeout", detail };
    }
    if (status === 403) {
      return { kind: "machine_blocked", detail: "Air Canada answered 403 (access denied)." };
    }

    let nudged = false;
    let firstAnswerAt: number | null = null;
    let lastCount = 0;
    let countChangedAt = 0;
    let pollTick = 0;
    while (Date.now() - started < timeoutMs) {
      pollTick++;
      if (pollTick % (4 + Math.floor(Math.random() * 4)) === 0) {
        await moveMouseRandom(page);
      }
      // Once the page has settled from the navigation, give the form one nudge in
      // case the entry page did not auto-run the search.
      if (!nudged && Date.now() - started > SIGN_IN_GRACE_MS) {
        nudged = true;
        await nudgeSearch(page);
      }
      const count = flightCount(listener.payloads);
      if (count > 0) {
        if (count !== lastCount) {
          lastCount = count;
          countChangedAt = Date.now();
        }
        await scrollHuman(page);
        const settled = Date.now() - countChangedAt >= RESULTS_SETTLE_MS;
        if (settled && listener.pendingShopRequests() === 0) {
          return { kind: "flights", payloads: [...listener.payloads] };
        }
      } else if (listener.payloads.length > 0) {
        firstAnswerAt ??= Date.now();
        if (Date.now() - firstAnswerAt > RESULTS_GRACE_MS) {
          return { kind: "flights", payloads: [...listener.payloads] };
        }
      }
      const verdict = await inspect(page, Date.now() - started);
      if (verdict) return verdict;
      await sleep(POLL_MS);
    }
    return lastCount > 0
      ? { kind: "flights", payloads: [...listener.payloads] }
      : { kind: "timeout", detail: "Air Canada's award search did not finish in time." };
  } finally {
    listener.stop();
  }
}
