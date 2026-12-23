import type { LegQuery } from "../types";
import type { AirlineSite } from "./site";

/**
 * United: the address of its own award ("book with miles") results page.
 *
 * Where the format comes from: several independent public sources agree on
 * it, one of which checked it in a real browser in October 2026. It still has
 * to be confirmed against a search run by the team before the extension
 * connector is built; if United changes it, this file is the only place to fix.
 *
 *   f, t   origin and destination airport codes
 *   d      departure day, YYYY-MM-DD
 *   tt=1   one-way (0 is a round trip; some published guides have this reversed)
 *   at=1   show prices in miles (0 shows money)
 *   px     number of passengers
 *   tqp=A  present on every award link United itself produces
 *   sc, taxng, newHP, clm, st   display defaults that United's own links carry
 *
 * Round trips and multi-city trips: every flight is opened as its own one-way
 * search. United prices award flights one direction at a time, so the miles
 * are the same, and the one-way link is the only format confirmed so far.
 * (A round-trip link would add "r" for the return day and change "tt"; the
 * published guides disagree on its values, so it is not used.)
 *
 * The cabin is deliberately NOT sent: United lists every cabin as a column on
 * the same results page, and the cabin codes for award searches are not
 * confirmed. The cabin chosen on our search form is kept with the search.
 *
 * Good to know: since 2026 United only shows miles prices to signed-in
 * members, and prices differ by account (cardholders and elites pay less).
 */
const RESULTS_PAGE = "https://www.united.com/en/us/fsr/choose-flights";

export const united: AirlineSite = {
  code: "united",
  version: "1.0.0",
  // United's one-time sign-in code is six digits.
  otpLength: 6,

  buildSearchUrl(query: LegQuery): string {
    const parameters = new URLSearchParams({
      f: query.origin,
      t: query.destination,
      d: query.date,
      tt: "1",
      at: "1",
      sc: "7",
      px: String(query.passengers),
      taxng: "1",
      newHP: "True",
      clm: "7",
      st: "bestmatches",
      tqp: "A",
    });
    return `${RESULTS_PAGE}?${parameters.toString()}`;
  },
};
