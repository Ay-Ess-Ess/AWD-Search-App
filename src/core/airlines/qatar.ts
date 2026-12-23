import type { LegQuery } from "../types";
import type { AirlineSite } from "./site";

/**
 * Qatar Airways (Privilege Club): the address of its award ("redeem Avios")
 * flight search.
 *
 * ⚠️ SPECULATIVE — NOT CONFIRMED AGAINST A REAL SEARCH. Unlike United, Qatar
 * publishes no award deep-link, and its award finder is a login-gated
 * single-page app. The format below is a best guess from Qatar's public
 * booking widget, built so a real search can correct it. THIS FILE IS THE ONE
 * PLACE TO FIX once a capture is run (`npm run qatar:read`), and `version`
 * stays below 1.0.0 until then.
 *
 * What is believed (from Qatar's own site and public write-ups):
 *  - Awards are booked on www.qatarairways.com (and the app), paid in Avios or
 *    Qmiles, with taxes/fees in cash; partners are Qatar Airways + British
 *    Airways and the wider oneworld network.
 *  - The member must be signed in to Privilege Club before any award price
 *    shows, so the worker signs in first (see worker/qatar) and then drives the
 *    award finder, rather than relying on this link alone to show results.
 *
 * Best guesses below, each to confirm:
 *  - the flight-selection path and the `bookingType=redemption` award flag;
 *  - the station / date / passenger parameter names;
 *  - the cabin mapping (Qatar has no premium economy — it maps to Economy).
 *
 * The cabin chosen on our form is also kept with the search itself, exactly as
 * for United, so a wrong cabin param here never loses the member's choice.
 */
const AWARD_FINDER = "https://www.qatarairways.com/app/booking/flight-selection";

/** Qatar's cabins as the booking widget is believed to name them. UNCONFIRMED. */
function cabinParam(cabin: LegQuery["cabin"]): string {
  switch (cabin) {
    case "business":
      return "Business";
    case "first":
      return "First";
    // Qatar Airways has no premium economy; it falls back to Economy.
    case "premium_economy":
    case "economy":
    default:
      return "Economy";
  }
}

export const qatar: AirlineSite = {
  code: "qatar",
  // Below 1.0.0 on purpose: the format is unconfirmed until a real capture.
  version: "0.1.0",
  // Qatar's Privilege Club one-time code is five digits (United's is six).
  otpLength: 5,

  buildSearchUrl(query: LegQuery): string {
    const parameters = new URLSearchParams({
      widget: "QR",
      searchType: "F",
      tripType: "O", // one-way; award prices are per direction, like United
      bookingType: "redemption", // the award / Avios flag — UNCONFIRMED
      fromStation: query.origin,
      toStation: query.destination,
      departing: query.date,
      adults: String(query.passengers),
      children: "0",
      infants: "0",
      cabin: cabinParam(query.cabin),
      selLang: "en",
    });
    return `${AWARD_FINDER}?${parameters.toString()}`;
  },
};
