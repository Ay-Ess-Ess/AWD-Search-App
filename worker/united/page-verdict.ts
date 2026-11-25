/**
 * Opens United's award results page for one flight in an account's window
 * and decides what United answered: flights, "please sign in", a ban of the
 * account, or a refusal of this whole computer.
 *
 * Not confirmed yet: United's exact wording for a locked account and for a
 * robot check (no test account has been banned so far). The patterns below
 * are the usual phrasings; the first real ban must be checked against them.
 * The words United showed are kept with every ban, so the admin sees them.
 *
 * "signed_out" means United showed its sign-in box instead of flights: a
 * person then signs in again by hand (see ../sign-in.ts).
 */
import type { Page } from "@playwright/test";
import { united } from "../../src/core/airlines/united";
import type { BanReason } from "../../src/core/award-search";
import type { LegQuery } from "../../src/core/types";
import { moveMouseRandom, scrollHuman } from "../human";
import { flightCount, listenForFlightData } from "./flight-data";

export type PageVerdict =
  | { kind: "flights"; payloads: unknown[] }
  | { kind: "signed_out" }
  | { kind: "banned"; reason: BanReason; message: string }
  | { kind: "machine_blocked"; detail: string }
  | { kind: "timeout"; detail: string };

const POLL_MS = 750;
/** United's page shows its sign-in box for a moment while it checks the session. */
const SIGN_IN_GRACE_MS = 5_000;
/**
 * United fetches its awards in two calls at once: the nonstop list comes back
 * in well under a second, the connections list several seconds later (it shops
 * every partner). The search returns only once no shopping call is still in
 * flight (see flight-data) and the flight count has then held steady this long,
 * so the connections are read too. A blind timer here used to return in the gap
 * between the two answers and keep only the nonstops.
 */
const RESULTS_SETTLE_MS = 2_000;
/**
 * How long to keep waiting after United's first (empty "validate") answer for
 * the real flight list. If none arrives in this time, the day truly has no
 * award seats, and the empty answer is returned as such.
 */
const RESULTS_GRACE_MS = 12_000;
const MAX_TEXT = 30_000;
const QUOTE_MAX = 200;

/** Akamai, which United uses at its edge, answers a refused computer with this page. */
const ACCESS_DENIED = /access denied[\s\S]{0,400}reference\s*#/i;
/** Browser errors United's edge causes when it drops a refused computer's connection. */
const REFUSED_CONNECTION = /ERR_HTTP2_PROTOCOL_ERROR|ERR_EMPTY_RESPONSE|ERR_CONNECTION_RESET/;
const LOCKED =
  /\b(account|mileageplus)\b[^.]{0,80}\b(locked|suspended|closed|deactivated|disabled)\b/i;
const ROBOT_CHECK =
  /verify (that )?you('| a)re (a )?human|are you a robot|press (&|and) hold|unusual (activity|traffic)|automated (requests|access|queries)/i;
const CHALLENGE_FRAME = 'iframe[src*="captcha" i], iframe[title*="challenge" i]';
const SIGN_IN_BOX = /sign in for the best experience/i;
/**
 * United's generic error. Seen in November 2026 when its protection refused
 * the automated browser's sign-in, before any password was sent.
 */
export const GENERIC_ERROR = /something went wrong/i;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * United's own words around the match, so the admin sees what United said:
 * the line of the page that holds it, plus the next line when the match is
 * only a heading ("Something went wrong" / "Sorry, something went wrong.
 * Please try again."). Never more than QUOTE_MAX characters.
 */
export function quote(text: string, pattern: RegExp): string {
  const lines = text
    .split(/\n+/)
    .map((line) => line.replaceAll(/\s+/g, " ").trim())
    .filter((line) => line !== "");
  const index = lines.findIndex((line) => pattern.test(line));
  let words = "";
  if (index === -1) {
    // A pattern that spans lines (Akamai's "Access Denied … Reference #").
    words = pattern.exec(text)?.[0].replaceAll(/\s+/g, " ").trim() ?? "";
  } else {
    const line = lines[index] ?? "";
    const next = lines[index + 1];
    words = line.length < 40 && next !== undefined ? `${line}. ${next}` : line;
  }
  return words.length > QUOTE_MAX ? `${words.slice(0, QUOTE_MAX - 1)}…` : words;
}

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
export async function blockOnPage(
  page: Page,
  text: string,
): Promise<Extract<PageVerdict, { kind: "banned" | "machine_blocked" }> | null> {
  if (ACCESS_DENIED.test(text)) {
    return { kind: "machine_blocked", detail: quote(text, ACCESS_DENIED) };
  }
  if (LOCKED.test(text)) {
    return { kind: "banned", reason: "locked", message: quote(text, LOCKED) };
  }
  if (ROBOT_CHECK.test(text) || (await challengeShown(page))) {
    const message = quote(text, ROBOT_CHECK) || "United showed a robot check.";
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
 * Scrolls the results gradually so United loads awards it keeps back until the
 * list is scrolled, while looking like a person browsing. Best-effort.
 */
async function nudgeLoadMore(page: Page): Promise<void> {
  await scrollHuman(page);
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
      const response = await page.goto(united.buildSearchUrl(leg), {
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
      return { kind: "machine_blocked", detail: "United answered 403 (access denied)." };
    }

    let firstAnswerAt: number | null = null;
    let lastCount = 0;
    let countChangedAt = 0;
    let pollTick = 0;
    while (Date.now() - started < timeoutMs) {
      pollTick++;
      // Every 4–7 polls, nudge the mouse to a random spot so the session looks
      // like someone sitting at the browser. The interval is randomised to avoid
      // a detectable fixed cadence.
      if (pollTick % (4 + Math.floor(Math.random() * 4)) === 0) {
        await moveMouseRandom(page);
      }
      const count = flightCount(listener.payloads);
      if (count > 0) {
        if (count !== lastCount) {
          lastCount = count;
          countChangedAt = Date.now();
        }
        // Keep pulling (United loads more as the page scrolls) until it has
        // stopped fetching and the count has settled, so the connections are in
        // too. A shopping call still in flight means more awards are coming; the
        // whole-page timeout below still bounds a call that never answers.
        await nudgeLoadMore(page);
        const settled = Date.now() - countChangedAt >= RESULTS_SETTLE_MS;
        if (settled && listener.pendingShopRequests() === 0) {
          return { kind: "flights", payloads: [...listener.payloads] };
        }
      } else if (listener.payloads.length > 0) {
        firstAnswerAt ??= Date.now();
        // Only the "validate" answer (empty flight list) after the grace: a
        // genuinely empty day (no award seats).
        if (Date.now() - firstAnswerAt > RESULTS_GRACE_MS) {
          return { kind: "flights", payloads: [...listener.payloads] };
        }
      }
      const verdict = await inspect(page, Date.now() - started);
      if (verdict) return verdict;
      await sleep(POLL_MS);
    }
    // Out of time: return whatever awards were gathered rather than dropping them.
    return lastCount > 0
      ? { kind: "flights", payloads: [...listener.payloads] }
      : { kind: "timeout", detail: "United's results page did not finish in time." };
  } finally {
    listener.stop();
  }
}
