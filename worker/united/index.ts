/**
 * United as an `AirlineConnector`: this wires the United-specific modules in
 * this folder (the results reader, the page-verdict detector, the sign-in form,
 * the flight-data listener) to the shared interface the worker's search and
 * sign-in loops use. The reference connector — new airlines mirror this layout.
 */
import type { LegQuery } from "../../src/core/types";
import { united } from "../../src/core/airlines/united";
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

/** A flight that only serves to show United's sign-in box and then some prices. */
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

export const unitedConnector: AirlineConnector = {
  code: "united",

  searchOnResultsPage,
  readFlights,

  async openSignInPage(page) {
    // United shows its sign-in box on the award results page itself, so a sample
    // flight both prompts the sign-in and (once in) shows some prices.
    await page.goto(united.buildSearchUrl(sampleFlight())).catch(() => undefined);
  },
  listenForFlightData,
  pageText,
  blockOnPage,
  signInBoxVisible,
  autoFillSignIn,
  otpRequested,
  async fillOtp(page, code) {
    // The shared loop only needs it to try; United's own CodeOutcome is dropped.
    await fillOtp(page, code);
  },
  signInErrorText,
  genericErrorText: (text) => (GENERIC_ERROR.test(text) ? quote(text, GENERIC_ERROR) : null),
};
