/**
 * Qatar Airways (Privilege Club) as an `AirlineConnector`: wires the
 * Qatar-specific modules in this folder to the shared interface the worker's
 * search and sign-in loops use. Mirrors worker/united/index.ts.
 *
 * ⚠️ SPECULATIVE until a real capture confirms the URL, the result JSON and the
 * sign-in selectors (see the files in this folder and src/core/airlines/qatar*).
 * It is wired into the live rotation on purpose (the team chose to build it now
 * and correct it against a real search); it fails safe — a search that cannot
 * be read comes back as timeout/unreadable rather than a wrong result.
 */
import { qatar } from "../../src/core/airlines/qatar";
import type { LegQuery } from "../../src/core/types";
import type { AirlineConnector } from "../connectors/types";
import { quote } from "../util";
import { listenForFlightData } from "./flight-data";
import {
  GENERIC_ERROR,
  blockOnPage,
  pageText,
  searchOnResultsPage,
  signInBoxVisible,
  signedOut,
} from "./page-verdict";
import { readFlights } from "./read-flights";
import { autoFillSignIn, fillOtp, openLogin, otpRequested, signInErrorText } from "./sign-in-form";
import { closeLoginPopups } from "./surface";

const SAMPLE_DAYS_AHEAD = 30;

/** A flight that only serves to prompt Qatar's sign-in and then show some prices. */
function sampleFlight(): LegQuery {
  const day = new Date(Date.now() + SAMPLE_DAYS_AHEAD * 24 * 60 * 60 * 1000);
  return {
    origin: "DOH",
    destination: "LHR",
    date: day.toLocaleDateString("en-CA"),
    cabin: "economy",
    passengers: 1,
  };
}

export const qatarConnector: AirlineConnector = {
  code: "qatar",

  searchOnResultsPage,
  readFlights,

  async openSignInPage(page) {
    // The award finder opens in cash mode behind a "Log in" button that opens the
    // Privilege Club login in a SEPARATE popup window. Open the search, then that
    // popup; the saved sign-in is typed into the popup (see autoFillSignIn and
    // ./surface). After login Qatar returns to the search, where the award (Avios)
    // prices load.
    // Start clean: drop any stale login popup left over from a previous attempt.
    await closeLoginPopups(page);
    await page.goto(qatar.buildSearchUrl(sampleFlight())).catch(() => undefined);
    await openLogin(page);
  },
  listenForFlightData,
  pageText,
  blockOnPage,
  signInBoxVisible,
  signedOut,
  autoFillSignIn,
  otpRequested,
  async fillOtp(page, code) {
    await fillOtp(page, code);
  },
  signInErrorText,
  genericErrorText: (text) => (GENERIC_ERROR.test(text) ? quote(text, GENERIC_ERROR) : null),
};
