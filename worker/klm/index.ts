/**
 * KLM (Flying Blue) as an `AirlineConnector`: wires the KLM-specific modules in
 * this folder to the shared interface the worker's search and sign-in loops use.
 * Mirrors worker/aircanada/index.ts.
 *
 * KLM blocks replaying its award GraphQL call (a per-request in-browser proof-of-
 * work token guards it), so the search lets the real signed-in browser run it:
 * it drives KLM's "Book a flight" widget and reads the answer. The driving is
 * deterministic and fail-fast (see ./page-verdict.ts), with selectors confirmed
 * from a captured widget DOM (`npm run klm:capture`). The reader
 * (src/core/airlines/klm-results.ts) is confirmed from a real capture.
 */
import { klm } from "../../src/core/airlines/klm";
import type { LegQuery } from "../../src/core/types";
import type { AirlineConnector } from "../connectors/types";
import { quote } from "../util";
import { listenForFlightData } from "./flight-data";
import {
  GENERIC_ERROR,
  blockOnPage,
  dismissCookieBanner,
  enableAwardSearch,
  fillSearchForm,
  pageText,
  searchOnResultsPage,
  signInBoxVisible,
  signedOut,
} from "./page-verdict";
import { readFlights } from "./read-flights";
import { autoFillSignIn, fillOtp, otpRequested, signInErrorText } from "./sign-in-form";

const SAMPLE_DAYS_AHEAD = 30;

/** A flight that only serves to prompt KLM's sign-in and then show some prices. */
function sampleFlight(): LegQuery {
  const day = new Date(Date.now() + SAMPLE_DAYS_AHEAD * 24 * 60 * 60 * 1000);
  return {
    origin: "AMS",
    destination: "JFK",
    date: day.toLocaleDateString("en-CA"),
    cabin: "economy",
    passengers: 1,
  };
}

export const klmConnector: AirlineConnector = {
  code: "klm",

  searchOnResultsPage,
  readFlights,

  async openSignInPage(page) {
    // KLM's home widget is usable signed out, so opening it does NOT force a
    // login. Turning on "Book with Miles" while signed out pops the "Flying Blue
    // Miles — Log in to your Flying Blue account" dialog (confirmed from a real
    // window), which is the gateway to the sign-in box the loop then fills. This
    // is one deterministic toggle, not form-driving. Never throws.
    await page
      .goto(klm.buildSearchUrl(sampleFlight()), { waitUntil: "domcontentloaded" })
      .catch(() => undefined);
    await dismissCookieBanner(page);
    await enableAwardSearch(page).catch(() => undefined);
  },

  async afterSignIn(page) {
    // KLM signs in on a separate identity site, so it lands back on the home/
    // account page, not the results. Run the sample Miles search so the results —
    // and their flight data — appear, which is what marks the account ready. Also
    // covers an account that was ALREADY signed in when the window opened.
    await page
      .goto(klm.buildSearchUrl(sampleFlight()), { waitUntil: "domcontentloaded" })
      .catch(() => undefined);
    await dismissCookieBanner(page);
    await fillSearchForm(page, sampleFlight());
  },
  listenForFlightData,
  pageText,
  blockOnPage,
  signInBoxVisible,
  signedOut,
  autoFillSignIn,
  otpRequested,
  async fillOtp(page, code) {
    // The shared loop only needs it to try; KLM's own CodeOutcome is dropped.
    await fillOtp(page, code);
  },
  signInErrorText,
  genericErrorText: (text) => (GENERIC_ERROR.test(text) ? quote(text, GENERIC_ERROR) : null),
};
