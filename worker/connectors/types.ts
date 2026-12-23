/**
 * The airline connector: everything that is specific to ONE airline's own
 * website, behind one interface. The worker's search and sign-in loops
 * (worker/search.ts, worker/sign-in.ts) hold the shared machinery — picking an
 * account, the state machine, cooldowns, the one-time-code relay, retries — and
 * call a connector for the airline-specific parts: opening the results page,
 * reading the flights, driving the sign-in box.
 *
 * One worker runs every airline. It keeps one browser window per account and
 * dispatches by `account.airlineCode` to the matching connector (see
 * ./index.ts). To add an airline, implement this interface in
 * `worker/<airline>/` and register it in ./index.ts — nothing in the shared
 * loops needs to change.
 */
import type { Page } from "@playwright/test";
import type { BanReason } from "../../src/core/award-search";
import type { AwardOption, LegQuery } from "../../src/core/types";
import type { AccountCredentials } from "../credentials";

/** What the airline's results page turned out to show. Shared across airlines. */
export type PageVerdict =
  | { kind: "flights"; payloads: unknown[] }
  | { kind: "signed_out" }
  | { kind: "banned"; reason: BanReason; message: string }
  | { kind: "machine_blocked"; detail: string }
  | { kind: "timeout"; detail: string };

/** A block the sign-in loop watches for: the airline banned the account, or refused the computer. */
export type SignInBlock = Extract<PageVerdict, { kind: "banned" | "machine_blocked" }>;

/** How an attempt to type the saved sign-in ended. */
export type FillOutcome =
  | "filled" // email and password were typed and sent
  | "email_only" // email went in, but no password field appeared (a code may be next)
  | "no_form" // the sign-in fields were not found
  | "error"; // something unexpected; the person takes over

/**
 * Collects the flight answers the airline's results page receives from the
 * airline's own servers. `payloads` fills as answers arrive; `stop()` detaches.
 * A non-empty `payloads` during sign-in means the account is signed in and the
 * page is showing flights.
 */
export interface FlightDataListener {
  payloads: unknown[];
  /** The airline's shopping calls still waiting for an answer (0 = the list is complete). */
  pendingShopRequests: () => number;
  stop: () => void;
}

/**
 * One airline's own site, as the worker drives it. Every method is best-effort
 * and must not throw for an ordinary page state (a missing field, a slow load):
 * the shared loops decide what to do from the values returned.
 */
export interface AirlineConnector {
  /** Matches `Airline.code` and `AwardAccount.airlineCode`, e.g. "united". */
  readonly code: string;

  // ---- searching ----

  /**
   * Opens the airline's award results page for one flight in the account's
   * window and decides what the airline answered.
   */
  searchOnResultsPage(page: Page, leg: LegQuery, timeoutMs: number): Promise<PageVerdict>;

  /**
   * Turns the captured flight answers into award options (miles and taxes for
   * one passenger). null means "the airline answered, but it could not be read";
   * a day with no award seats is an empty array, not null.
   */
  readFlights(payloads: unknown[], leg: LegQuery): AwardOption[] | null;

  // ---- signing in (driven by the shared loop in worker/sign-in.ts) ----

  /** Navigates the window to the airline's sign-in page (usually a sample-flight search). */
  openSignInPage(page: Page): Promise<void>;

  /**
   * Optional. After the airline signs the account in, bring the window to a
   * results page so flight data appears and the account counts as ready. Needed
   * for airlines (KLM) whose sign-in happens AWAY from the results page (on a
   * separate identity site); omit it when signing in already lands on flights
   * (United shows the sign-in box on the results page itself). Never throws.
   */
  afterSignIn?(page: Page): Promise<void>;

  /** Starts listening for flight answers on the page (also used to detect "signed in"). */
  listenForFlightData(page: Page, label: string): FlightDataListener;

  /** The page's visible text, bounded, for the loop's wording checks. */
  pageText(page: Page): Promise<string>;

  /** A ban of the account or a refusal of the computer shown on the page, or null. */
  blockOnPage(page: Page, text: string): Promise<SignInBlock | null>;

  /** True when the airline's sign-in box is on screen (time to type the saved sign-in). */
  signInBoxVisible(page: Page): Promise<boolean>;

  /**
   * True when the page shows the account is signed OUT (optional). Some airlines
   * (Qatar) show the same results page signed in or out, so flight data alone
   * does not prove a session; the sign-in loop will not mark an account ready
   * while this returns true. Omit it when flight data implies a live session.
   */
  signedOut?(page: Page): Promise<boolean>;

  /** Types the saved email and password into the sign-in box and submits. Never throws. */
  autoFillSignIn(page: Page, creds: AccountCredentials): Promise<FillOutcome>;

  /** True when the airline is on its one-time-code screen. `text` is the page text already read. */
  otpRequested(page: Page, text: string): Promise<boolean>;

  /** Types the one-time code into the airline's box and submits. Never throws. */
  fillOtp(page: Page, code: string): Promise<void>;

  /** The airline's inline sign-in error (a wrong password, say), or null when there is none. */
  signInErrorText(text: string): string | null;

  /** The airline's generic "something went wrong" block (the automated browser refused), or null. */
  genericErrorText(text: string): string | null;
}
