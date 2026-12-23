/**
 * Opens Qatar's award results for one flight in an account's window and decides
 * what Qatar answered: award flights, "please sign in", a ban of the account, or
 * a refusal of this whole computer.
 *
 * Qatar shows the SAME flight list whether signed in or out, priced in cash by
 * default; only a signed-in member can switch it to Avios (award) prices with
 * the page's "QAR | Avios" toggle. So two things are load-bearing here: the
 * search switches to Avios and settles on AWARD options only, and a signed-out
 * page (its "Log in" pill / login box) is caught BEFORE its cash fares are read,
 * so a dropped session is never mistaken for an (empty) award result. If nothing
 * readable arrives it fails safe (timeout) rather than inventing a result.
 */
import type { Page } from "@playwright/test";
import { qatar } from "../../src/core/airlines/qatar";
import { readQatarAnswers } from "../../src/core/airlines/qatar-results";
import type { LegQuery } from "../../src/core/types";
import type { PageVerdict, SignInBlock } from "../connectors/types";
import { moveMouseRandom, scrollHuman } from "../human";
import { quote, sleep } from "../util";
import { listenForFlightData } from "./flight-data";
import { closeLoginPopups, loginSurface } from "./surface";

const POLL_MS = 750;
/** The sign-in box may flash for a moment while Qatar checks the session. */
const SIGN_IN_GRACE_MS = 5_000;
/** Once flights are in, wait this long with no change (and no pending calls) before returning. */
const RESULTS_SETTLE_MS = 2_500;
/** How long to keep waiting for a real flight list before calling the day empty. */
const RESULTS_GRACE_MS = 15_000;
const MAX_TEXT = 30_000;

/** Akamai-style edge refusal of the computer. UNCONFIRMED. */
const ACCESS_DENIED = /access denied[\s\S]{0,400}reference\s*#/i;
const REFUSED_CONNECTION = /ERR_HTTP2_PROTOCOL_ERROR|ERR_EMPTY_RESPONSE|ERR_CONNECTION_RESET/;
const LOCKED =
  /\b(privilege club|account|membership)\b[^.]{0,80}\b(locked|suspended|blocked|closed|deactivated|disabled)\b/i;
const ROBOT_CHECK =
  /verify (that )?you('| a)re (a )?human|are you a robot|press (&|and) hold|unusual (activity|traffic)|automated (requests|access|queries)/i;
const CHALLENGE_FRAME = 'iframe[src*="captcha" i], iframe[title*="challenge" i]';
/** Qatar's Privilege Club login prompt. The first is the real heading; the rest are fallbacks. */
const SIGN_IN_BOX =
  /log ?in to your account|email address or membership|log ?in to (your )?privilege club|privilege club login|sign in to (continue|redeem|see|view)|please (log|sign) ?in/i;
/** Qatar's generic error when its protection refuses the automated browser. UNCONFIRMED. */
export const GENERIC_ERROR = /something went wrong|unable to (complete|process) your request/i;

export async function pageText(page: Page): Promise<string> {
  // The sign-in form is a popup window, so read whichever window holds it; during
  // a search there is no popup and this is just the results page.
  const text = await loginSurface(page)
    .locator("body")
    .innerText({ timeout: 2_000 })
    .catch(() => "");
  return text.slice(0, MAX_TEXT);
}

export async function signInBoxVisible(page: Page): Promise<boolean> {
  // The login popup is open once its "…or membership number" field or a password
  // field is on screen. Match ONLY those: a bare "email" match would also catch
  // the newsletter box in Qatar's page footer, so a fully signed-in page would
  // look like a sign-in box and stall the worker in "Signing in…". The membership
  // wording and a password field are both unique to the real login.
  const surface = loginSurface(page);
  const field = surface
    .getByLabel(/email address or membership|membership number|privilege club number/i)
    .or(surface.getByPlaceholder(/email address or membership|membership number/i))
    .or(surface.locator('input[type="password"]'))
    .filter({ visible: true })
    .first();
  if (await field.isVisible().catch(() => false)) return true;
  return surface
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

/**
 * The header "Log in" pill, matched exactly so the "Log in to unlock…" promo
 * banner and other prose never count. When the member is signed in their name
 * replaces this pill, so its presence means the account is signed out.
 */
async function loginButtonVisible(page: Page): Promise<boolean> {
  const button = page
    .getByRole("button", { name: /^\s*log\s?in\s*$/i })
    .or(page.getByRole("link", { name: /^\s*log\s?in\s*$/i }))
    .filter({ visible: true })
    .first();
  return button.isVisible().catch(() => false);
}

/**
 * True when Qatar's page shows the account is signed OUT — the Privilege Club
 * login box/popup, or the header "Log in" pill. Signed-out pages still list cash
 * fares, so the search and the sign-in loop both check this before those fares
 * are taken for a result (a dropped session must sign back in, not "succeed").
 */
export async function signedOut(page: Page): Promise<boolean> {
  return (await signInBoxVisible(page)) || (await loginButtonVisible(page));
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
    const message = quote(text, ROBOT_CHECK) || "Qatar showed a robot check.";
    return { kind: "banned", reason: "robot_check", message };
  }
  return null;
}

/**
 * Best-effort nudge so the award finder actually runs a search when the
 * deep-link only pre-fills the form. Clicks a plausible search button once.
 * UNCONFIRMED selectors — never throws, and the capture corrects them.
 */
async function nudgeSearch(page: Page): Promise<void> {
  const button = page
    .getByRole("button", { name: /search|show flights|find flights|continue/i })
    .first();
  await button.click({ timeout: 2_000 }).catch(() => undefined);
}

/**
 * Qatar's results open showing cash (QAR) fares; the award prices are behind an
 * "Avios" toggle next to the currency one. Clicking it switches the page to
 * award pricing and makes Qatar fetch the Avios amounts we actually want.
 * Best-effort, never throws; returns true once the toggle has been clicked.
 * Confirmed present on the real results page (2026-11-27).
 */
async function showAviosPrices(page: Page): Promise<boolean> {
  const toggle = page
    .getByRole("tab", { name: /^avios$/i })
    .or(page.getByRole("radio", { name: /^avios$/i }))
    .or(page.getByRole("button", { name: /^avios$/i }))
    .or(page.getByText(/^avios$/i))
    .first();
  if (!(await toggle.isVisible().catch(() => false))) return false;
  await toggle.click({ timeout: 2_000 }).catch(() => undefined);
  return true;
}

export async function searchOnResultsPage(
  page: Page,
  leg: LegQuery,
  timeoutMs: number,
): Promise<PageVerdict> {
  const listener = listenForFlightData(page, `${leg.origin}-${leg.destination}-${leg.date}`);
  const started = Date.now();
  // The account is signed in by now; close any stale login popup so the results
  // page is not mistaken for "signed out" (which would re-trigger a sign-in).
  await closeLoginPopups(page);
  try {
    let status: number | null = null;
    try {
      const response = await page.goto(qatar.buildSearchUrl(leg), {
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
      return { kind: "machine_blocked", detail: "Qatar answered 403 (access denied)." };
    }

    let nudged = false;
    let switchedToAvios = false;
    let lastAwardCount = 0;
    let awardChangedAt = 0;
    let noAwardSince: number | null = null;
    let pollTick = 0;
    while (Date.now() - started < timeoutMs) {
      pollTick++;
      const elapsed = Date.now() - started;
      if (pollTick % (4 + Math.floor(Math.random() * 4)) === 0) {
        await moveMouseRandom(page);
      }
      // Nudge the form once in case the deep-link did not auto-run the search,
      // then switch from cash to Avios (award) pricing once the toggle appears.
      if (!nudged && elapsed > SIGN_IN_GRACE_MS) {
        nudged = true;
        await nudgeSearch(page);
      }
      if (!switchedToAvios) {
        switchedToAvios = await showAviosPrices(page);
      }

      const text = await pageText(page);
      const block = await blockOnPage(page, text);
      if (block) return block;
      // A dropped session shows cash fares AND a sign-in prompt. Catch it before
      // those cash fares are read as a (wrong, empty) award result.
      if (elapsed > SIGN_IN_GRACE_MS && (await signedOut(page))) {
        return { kind: "signed_out" };
      }
      if (GENERIC_ERROR.test(text)) {
        return { kind: "machine_blocked", detail: quote(text, GENERIC_ERROR) };
      }

      const reading = readQatarAnswers(listener.payloads);
      if (reading.options.length > 0) {
        // Award prices are in. Wait for the list to stop growing (and Qatar's
        // shopping calls to finish) so no fare is missed, then return.
        if (reading.options.length !== lastAwardCount) {
          lastAwardCount = reading.options.length;
          awardChangedAt = Date.now();
        }
        await scrollHuman(page);
        const settled = Date.now() - awardChangedAt >= RESULTS_SETTLE_MS;
        if (settled && listener.pendingShopRequests() === 0) {
          return { kind: "flights", payloads: [...listener.payloads] };
        }
      } else if (switchedToAvios && reading.flightCount > 0) {
        // Signed in, the flight list loaded and Avios is selected, but no award
        // fare came back: this day has no award seats. Give the Avios call time.
        noAwardSince ??= Date.now();
        if (Date.now() - noAwardSince > RESULTS_GRACE_MS && listener.pendingShopRequests() === 0) {
          return { kind: "flights", payloads: [...listener.payloads] };
        }
      }
      await sleep(POLL_MS);
    }
    return lastAwardCount > 0
      ? { kind: "flights", payloads: [...listener.payloads] }
      : { kind: "timeout", detail: "Qatar's award finder did not finish in time." };
  } finally {
    listener.stop();
  }
}
