/**
 * Runs KLM's award search for one flight in an account's signed-in window and
 * decides what KLM answered: flights, "please sign in", a ban of the account, or
 * a refusal of this whole computer.
 *
 * KLM's "Book with Miles" results are a login-gated single-page app with no
 * usable deep link (the results live at the SPA state `/search/flights/0`, and
 * its search is sent only as a GraphQL POST), and KLM blocks replaying that
 * GraphQL call directly (a per-request in-browser proof-of-work token guards it).
 * So the search lets the real signed-in browser run the search: it drives KLM's
 * "Book a flight" widget and reads the `availableOffers` answer the SPA fetches
 * (see ./flight-data.ts and src/core/airlines/klm-results.ts).
 *
 * The driving is deterministic and FAIL-FAST: it fills the form once and, the
 * moment a field cannot be filled with the asked airport (no suggestion matches
 * the code), it stops and returns a clear timeout instead of submitting a
 * half-filled form (which KLM would reject, then the search would wait the full
 * timeout for an answer that never comes). The selectors are confirmed from a
 * captured widget DOM (npm run klm:capture, 2026-12-06): the booking widget is an
 * Angular app with stable hooks —
 *   - station pickers: `<span role=combobox id="bwc-station-picker-input-0">`
 *     (From) / `-1` (To); typing filters a `role=listbox` of `role=option`s whose
 *     names carry the IATA code (e.g. "…All airports AMS", "…Airport JFK").
 *   - trip:   `combobox "Trip"` (testid bwsfe-widget__trip-type-selector).
 *   - cabin:  `combobox "Select travel class"` (bwsfe-widget__cabin-class-select).
 *   - date:   toggle button "Departure date …" (bwsfe-datepicker__toggle-button)
 *     opens a calendar whose day buttons are `#bwc-day_YYYY_M_D` (month 0-based,
 *     day not padded); "Confirm dates" is bwc-calendar__confirm-button.
 *   - miles:  `role=switch` "Book with (my N) Miles".
 *   - submit: button "Search flights" (bwsfe-widget__search-button).
 *
 * Every step logs a concise `[klm]` line to the worker's output (silence with
 * KLM_DEBUG=0) so a live run shows exactly where it got to.
 */
import type { Frame, Locator, Page } from "@playwright/test";
import { klm } from "../../src/core/airlines/klm";
import type { Cabin, LegQuery } from "../../src/core/types";
import type { PageVerdict, SignInBlock } from "../connectors/types";
import { quote, sleep } from "../util";
import { flightCount, listenForFlightData } from "./flight-data";

const POLL_MS = 750;
/** The sign-in box may flash for a moment while KLM checks the session. */
const SIGN_IN_GRACE_MS = 5_000;
/** Once flights are in, wait this long with no change (and no pending calls) before returning. */
const RESULTS_SETTLE_MS = 2_500;
/** How long to keep waiting for a real flight list before calling the day empty. */
const RESULTS_GRACE_MS = 15_000;
const MAX_TEXT = 30_000;

/** Debug breadcrumbs for the form-driving; on by default, set KLM_DEBUG=0 to silence. */
const DEBUG = process.env.KLM_DEBUG !== "0";
function log(...args: unknown[]): void {
  if (DEBUG) console.log("[klm]", ...args);
}

/** Akamai-style edge refusal of the computer (KLM fronts with Akamai). UNCONFIRMED. */
const ACCESS_DENIED = /access denied[\s\S]{0,400}reference\s*#/i;
const REFUSED_CONNECTION = /ERR_HTTP2_PROTOCOL_ERROR|ERR_EMPTY_RESPONSE|ERR_CONNECTION_RESET/;
const LOCKED =
  /\b(flying blue|account|membership)\b[^.]{0,80}\b(locked|suspended|blocked|closed|deactivated|disabled)\b/i;
const ROBOT_CHECK =
  /verify (that )?you('| a)re (a )?human|are you a robot|press (&|and) hold|unusual (activity|traffic)|automated (requests|access|queries)/i;
const CHALLENGE_FRAME = 'iframe[src*="captcha" i], iframe[title*="challenge" i]';
/**
 * Flying Blue's "you must be signed in" prompt. The "Flying Blue Miles / Log in to
 * your Flying Blue account to book a ticket with Miles" dialog — which pops the
 * moment Book-with-Miles is turned on while signed out — is confirmed from a real
 * worker window; the other wordings are still best guesses.
 */
const SIGN_IN_BOX =
  /sign ?in to (your )?(flying blue|klm)|log ?in to (your )?flying blue|log ?in to (continue|book|redeem|see|view)|book (a )?ticket with miles|please (sign|log) ?in|enter your flying blue/i;
/** KLM's generic error when its protection refuses the automated browser. UNCONFIRMED. */
export const GENERIC_ERROR = /something went wrong|unable to (complete|process) your request/i;
/**
 * KLM's own form-validation banner, shown when "Search flights" is pressed with a
 * field unfilled or two identical cities. Confirmed from a real window ("Please
 * select both a departure and arrival city. They must be different cities."). If
 * this shows, the search never ran — bail at once rather than wait for an answer.
 */
const FORM_INVALID =
  /select both a departure and arrival|must be different cities|select a (travel )?date|enter (a )?(departure|destination|arrival)|select (a|an) (destination|arrival|departure)/i;

export async function pageText(page: Page): Promise<string> {
  const text = await page
    .locator("body")
    .innerText({ timeout: 2_000 })
    .catch(() => "");
  return text.slice(0, MAX_TEXT);
}

export async function signInBoxVisible(page: Page): Promise<boolean> {
  const byText = await page
    .getByText(SIGN_IN_BOX)
    .first()
    .isVisible()
    .catch(() => false);
  if (byText) return true;
  // After an award search while signed out, KLM shows the Flying Blue login — an
  // email/number box and a password box. A visible password field is that box.
  return visible(page.locator('input[type="password"]').first(), 250);
}

/**
 * True while the account is still signed OUT: KLM's header shows a "Log in"
 * link/button, which is replaced once a member is signed in. Used so a search
 * never mistakes a signed-out session for a finished one, and so the sign-in
 * loop never marks an account ready off a signed-out answer. Conservative: a
 * "Flying Blue"/"My Trip" nav item is always present, so only "Log in" counts.
 */
export async function signedOut(page: Page): Promise<boolean> {
  const loginLink = page
    .getByRole("link", { name: /^\s*log\s?in\b/i })
    .or(page.getByRole("button", { name: /^\s*log\s?in\b/i }))
    .first();
  return loginLink.isVisible().catch(() => false);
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
    const message = quote(text, ROBOT_CHECK) || "KLM showed a robot check.";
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

async function visible(locator: Locator, timeout: number): Promise<boolean> {
  return locator
    .waitFor({ state: "visible", timeout })
    .then(() => true)
    .catch(() => false);
}

/** Clicks an "Accept"/"Agree" button in a cookie-consent dialog, if one is up. */
async function clickConsentAccept(where: Page | Frame, timeout: number): Promise<boolean> {
  const accept = where
    .getByRole("button", { name: /^\s*(accept|agree|allow all|accept all|i agree|ok)\b/i })
    .first();
  if (!(await visible(accept, timeout))) return false;
  await accept.click({ timeout: 2_000 }).catch(() => undefined);
  await sleep(400);
  return true;
}

/**
 * KLM covers the page with a "KLM uses cookies" consent modal that blocks every
 * click until it is answered; accept it so the booking widget and the sign-in box
 * become reachable. Best-effort: if there is no banner (already answered, or none
 * shown), nothing happens. Confirmed from a real worker window.
 */
export async function dismissCookieBanner(page: Page): Promise<void> {
  if (await clickConsentAccept(page, 3_000)) {
    log("cookie banner accepted");
    return;
  }
  // Some consent tools render the dialog inside an iframe.
  for (const frame of page.frames()) {
    if (frame === page.mainFrame()) continue;
    if (await clickConsentAccept(frame, 400)) {
      log("cookie banner accepted (iframe)");
      return;
    }
  }
}

/**
 * Turns on KLM's "Book with Miles" switch so the search prices awards, not cash.
 * Confirmed: a `role=switch` labelled "Book with Miles" (signed in it reads "Book
 * with my N Miles"). Exported because toggling it while signed out is also what
 * pops the Flying Blue login, which the sign-in flow uses. Best-effort.
 */
export async function enableAwardSearch(page: Page): Promise<void> {
  const toggle = page.getByRole("switch", { name: /book with.*mile/i }).first();
  if (!(await visible(toggle, 2_000))) {
    log("miles switch not found");
    return;
  }
  // Only click when it is clearly off, so we never turn it back off.
  const checked = await toggle.isChecked().catch(() => null);
  if (checked === false) {
    await toggle.click({ timeout: 2_000 }).catch(() => undefined);
    log("miles switch turned on");
  } else {
    log(`miles switch already ${checked === true ? "on" : "unknown"}`);
  }
}

/** The text a station picker currently shows (its chosen airport/city), for logs. */
async function stationText(page: Page, which: 0 | 1): Promise<string> {
  const field = page.locator(`#bwc-station-picker-input-${which}`).first();
  return ((await field.textContent().catch(() => "")) ?? "").trim();
}

/**
 * Fills one of KLM's station pickers (`which` 0 = From, 1 = To) with an airport
 * code and takes the matching suggestion. Returns whether a suggestion carrying
 * that exact code was taken.
 *
 * KLM's picker is a custom `role=combobox` span, so keys are typed into the
 * focused element. The crucial rule: only an option whose name contains the typed
 * code is accepted. It must NEVER fall back to "the first option", because when
 * typing does not register the list still shows the default city (Amsterdam) and
 * taking its first option silently fills both fields with Amsterdam — a garbage
 * search KLM rejects, after which the search waits the full timeout for nothing.
 */
async function fillStation(page: Page, which: 0 | 1, code: string): Promise<boolean> {
  const label = which === 0 ? "From" : "To";
  const field = page
    .locator(`#bwc-station-picker-input-${which}`)
    .or(page.getByRole("combobox", { name: label, exact: true }))
    .first();
  if (!(await visible(field, 5_000))) {
    log(`${label}: field not found`);
    return false;
  }
  await field.scrollIntoViewIfNeeded({ timeout: 2_000 }).catch(() => undefined);
  await field.click({ timeout: 3_000 }).catch(() => undefined);
  await sleep(250);
  // Clear whatever the widget remembered (a native input/contenteditable clears on
  // select-all+Backspace; the extra Backspace covers a custom holder), then type
  // the code so the suggestion list filters down to it.
  await page.keyboard.press("ControlOrMeta+a").catch(() => undefined);
  await page.keyboard.press("Backspace").catch(() => undefined);
  await page.keyboard.type(code, { delay: 90 }).catch(() => undefined);
  await sleep(1_000); // let the suggestion list load

  const options = page.getByRole("option");
  // The code is always in an option's name ("…All airports AMS", "…Airport JFK").
  const byCode = options.filter({ hasText: new RegExp(`\\b${code}\\b`, "i") }).first();
  if (!(await visible(byCode, 2_500))) {
    const seen = await options.allInnerTexts().catch(() => []);
    log(`${label} "${code}": NO option matched — list still shows:`, seen.slice(0, 5));
    // Close the open picker so it cannot cover the next field.
    await page.keyboard.press("Escape").catch(() => undefined);
    return false;
  }
  await byCode.click({ timeout: 2_000 }).catch(() => undefined);
  await sleep(300);
  log(`${label} "${code}" -> ${JSON.stringify(await stationText(page, which))}`);
  return true;
}

const CABIN_OPTION: Record<Cabin, RegExp> = {
  economy: /economy/i,
  premium_economy: /premium/i,
  business: /business/i,
  // KLM sells no First; Business is its top award cabin, so search it.
  first: /business/i,
};

/**
 * Sets the cabin via KLM's "Select travel class" dropdown. Best-effort: the award
 * answer carries every cabin's price anyway (the reader filters to the one asked),
 * so a miss does not fail the search. Never throws.
 */
async function selectCabin(page: Page, cabin: Cabin): Promise<void> {
  const want = CABIN_OPTION[cabin];
  const select = page
    .getByRole("combobox", { name: "Select travel class", exact: true })
    .or(page.locator('[data-testid="bwsfe-widget__cabin-class-select"]'))
    .first();
  if (!(await visible(select, 2_000))) return;
  const current = ((await select.textContent().catch(() => "")) ?? "").trim();
  if (want.test(current)) {
    log(`cabin already ${JSON.stringify(current)}`);
    return;
  }
  await select.click({ timeout: 2_000 }).catch(() => undefined);
  const option = page.getByRole("option", { name: want }).first();
  if (await visible(option, 2_000)) await option.click({ timeout: 2_000 }).catch(() => undefined);
  else await page.keyboard.press("Escape").catch(() => undefined); // don't leave it open
  await sleep(200);
  log(`cabin ${cabin} -> ${JSON.stringify(((await select.textContent().catch(() => "")) ?? "").trim())}`);
}

/**
 * Sets the departure day. KLM's calendar renders every month at once and each day
 * is a button with a deterministic id `bwc-day_YYYY_M_D` (month 0-based, day not
 * zero-padded) and an aria-label "DD Month YYYY", so the right day is clicked
 * directly — no month navigation. Returns whether the day was clicked.
 */
async function fillDate(page: Page, date: string): Promise<boolean> {
  const toggle = page
    .getByRole("button", { name: /departure date/i })
    .or(page.locator('[data-testid="bwsfe-datepicker__toggle-button"]'))
    .first();
  if (!(await visible(toggle, 3_000))) {
    log("date toggle not found");
    return false;
  }
  await toggle.click({ timeout: 2_000 }).catch(() => undefined);

  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return false;
  const ariaLabel = `${String(day).padStart(2, "0")} ${MONTHS[month - 1]} ${year}`;
  const cell = page
    .locator(`#bwc-day_${year}_${month - 1}_${day}`)
    .or(page.getByRole("button", { name: ariaLabel }))
    .first();
  await cell.scrollIntoViewIfNeeded({ timeout: 3_000 }).catch(() => undefined);
  if (!(await visible(cell, 3_000))) {
    log(`date cell for ${date} (${ariaLabel}) not found`);
    return false;
  }
  await cell.click({ timeout: 2_000 }).catch(() => undefined);

  // The calendar confirms with a "Confirm dates" button when one is shown.
  const confirm = page
    .getByRole("button", { name: /confirm dates/i })
    .or(page.locator('[data-testid="bwc-calendar__confirm-button"]'))
    .first();
  if (await visible(confirm, 1_500)) await confirm.click({ timeout: 2_000 }).catch(() => undefined);
  log(`date -> ${date} (${ariaLabel})`);
  return true;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * Sets the trip to one-way via KLM's "Trip" dropdown (a mat-select whose value
 * text shows the current choice). Best-effort, never throws.
 */
async function selectOneWay(page: Page): Promise<void> {
  const trip = page
    .getByRole("combobox", { name: "Trip", exact: true })
    .or(page.locator('[data-testid="bwsfe-widget__trip-type-selector"]'))
    .first();
  if (!(await visible(trip, 2_000))) {
    log("trip selector not found");
    return;
  }
  const current = (await trip.textContent().catch(() => "")) ?? "";
  if (/one[- ]?way/i.test(current)) {
    log("trip already one-way");
    return;
  }
  await trip.click({ timeout: 2_000 }).catch(() => undefined);
  const option = page.getByRole("option", { name: /one[- ]?way/i }).first();
  if (await visible(option, 2_000)) await option.click({ timeout: 2_000 }).catch(() => undefined);
  else await page.keyboard.press("Escape").catch(() => undefined); // don't leave it open
  log("trip -> one-way");
}

/** Outcome of driving the widget: whether a real search was submitted, and why not. */
export interface FillResult {
  ok: boolean;
  detail: string;
}

/**
 * Fills KLM's "Book a flight" widget for one award leg and submits. Returns
 * ok=true only when BOTH the origin and destination were filled with the asked
 * airports and "Search flights" was pressed; otherwise ok=false with a reason, so
 * the caller fails fast instead of submitting a half-filled form or waiting on an
 * answer that will never come.
 *
 * Selectors confirmed from a captured widget DOM (see the file header). Exported
 * so the sign-in flow can run the same sample search post-login (to show prices).
 */
export async function fillSearchForm(page: Page, leg: LegQuery): Promise<FillResult> {
  // The consent modal, if still up, covers the whole widget — clear it first.
  await dismissCookieBanner(page);
  // One-way: each leg of a trip is searched on its own (see src/core/trips.ts).
  await selectOneWay(page);
  await selectCabin(page, leg.cabin);
  // Fill the route and date BEFORE turning on Miles: while signed out, enabling
  // Miles pops a "Log in to book with Miles" dialog that covers the fields, so
  // anything typed after it lands in the wrong place (confirmed from a window).
  const origin = await fillStation(page, 0, leg.origin);
  if (!origin) {
    return { ok: false, detail: `Could not set KLM's "From" to ${leg.origin}.` };
  }
  const destination = await fillStation(page, 1, leg.destination);
  if (!destination) {
    return { ok: false, detail: `Could not set KLM's "To" to ${leg.destination}.` };
  }
  await fillDate(page, leg.date);
  await enableAwardSearch(page);

  const search = page
    .getByRole("button", { name: /search flights/i })
    .or(page.locator('[data-testid="bwsfe-widget__search-button"]'))
    .first();
  if (!(await visible(search, 2_500))) {
    return { ok: false, detail: "KLM's Search-flights button was not found." };
  }
  await search.click({ timeout: 2_500 }).catch(() => undefined);
  log(`submitted ${leg.origin}->${leg.destination} ${leg.date} (${leg.cabin})`);
  return { ok: true, detail: "" };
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
      const response = await page.goto(klm.buildSearchUrl(leg), {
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
      return { kind: "machine_blocked", detail: "KLM answered 403 (access denied)." };
    }

    // Clear the "KLM uses cookies" consent modal before it can block the widget.
    await dismissCookieBanner(page);

    // An edge refusal, robot check or ban can show on the landing page itself.
    const landingBlock = await blockOnPage(page, await pageText(page));
    if (landingBlock) return landingBlock;

    // Let the signed-in browser run the search ONCE. If signed out, say so; if the
    // route fields can't be filled, fail fast with a clear reason instead of
    // clicking at nothing or submitting a form KLM will reject.
    const fill = await fillSearchForm(page, leg);
    if (!fill.ok) {
      if (await signedOut(page)) return { kind: "signed_out" };
      log(`fill failed: ${fill.detail}`);
      return { kind: "timeout", detail: fill.detail };
    }

    // KLM rejects an invalid form with a banner and never runs the search — catch
    // that at once rather than waiting the whole timeout for an answer.
    await sleep(1_500);
    if (await page.getByText(FORM_INVALID).first().isVisible().catch(() => false)) {
      const detail = quote(await pageText(page), FORM_INVALID) || "KLM rejected the search form.";
      log(`form rejected: ${detail}`);
      return { kind: "timeout", detail };
    }

    let lastCount = 0;
    let countChangedAt = 0;
    let firstAnswerAt: number | null = null;
    while (Date.now() - started < timeoutMs) {
      const count = flightCount(listener.payloads);
      if (count > 0) {
        if (count !== lastCount) {
          lastCount = count;
          countChangedAt = Date.now();
        }
        const settled = Date.now() - countChangedAt >= RESULTS_SETTLE_MS;
        if (settled && listener.pendingShopRequests() === 0) {
          log(`done: ${count} flight(s)`);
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
      : { kind: "timeout", detail: "KLM's award search did not finish in time." };
  } finally {
    listener.stop();
  }
}
