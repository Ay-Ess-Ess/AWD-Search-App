/**
 * Air Canada (Aeroplan) as an `AirlineConnector`: wires the Air-Canada-specific
 * modules in this folder to the shared interface the worker's search and sign-in
 * loops use. Mirrors worker/united/index.ts.
 *
 * ⚠️ SPECULATIVE until a real capture confirms the URL, the result JSON and the
 * sign-in selectors (see the files in this folder and src/core/airlines/air-canada*).
 * The reader deliberately recognizes nothing yet, so a search fails safe
 * (timeout/unreadable) rather than returning a wrong result. It is kept OUT of
 * the live rotation (not in LIVE_SEARCH_AIRLINES) until `npm run aircanada:read`
 * on a real capture backs the reader.
 */
import { airCanada } from "../../src/core/airlines/air-canada";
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
} from "./page-verdict";
import { readFlights } from "./read-flights";
import { autoFillSignIn, fillOtp, otpRequested, signInErrorText } from "./sign-in-form";

const SAMPLE_DAYS_AHEAD = 30;

/** A flight that only serves to prompt Air Canada's sign-in and then show some prices. */
function sampleFlight(): LegQuery {
  const day = new Date(Date.now() + SAMPLE_DAYS_AHEAD * 24 * 60 * 60 * 1000);
  return {
    origin: "YYZ",
    destination: "LHR",
    date: day.toLocaleDateString("en-CA"),
    cabin: "economy",
    passengers: 1,
  };
}

export const aircanadaConnector: AirlineConnector = {
  code: "aircanada",

  searchOnResultsPage,
  readFlights,

  async openSignInPage(page) {
    // Opening the award search forces the Aeroplan sign-in, and once in it also
    // shows some prices (so captured flight data confirms "ready").
    await page.goto(airCanada.buildSearchUrl(sampleFlight())).catch(() => undefined);
  },
  listenForFlightData,
  pageText,
  blockOnPage,
  signInBoxVisible,
  autoFillSignIn,
  otpRequested,
  async fillOtp(page, code) {
    // The shared loop only needs it to try; Air Canada's own CodeOutcome is dropped.
    await fillOtp(page, code);
  },
  signInErrorText,
  genericErrorText: (text) => (GENERIC_ERROR.test(text) ? quote(text, GENERIC_ERROR) : null),
};
