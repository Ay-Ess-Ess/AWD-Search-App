import type { LegQuery } from "../types";

/**
 * What the website needs to know about an airline's own site: how to open its
 * award search with the form values filled in.
 *
 * The browser extension will extend this with the page-reading half (find the
 * options on the results page, place the cash price beside each miles price).
 * Both halves of one airline stay together under `src/core/airlines`, so a
 * change on the airline's site means editing one place.
 */
export interface AirlineSite {
  /** Matches `Airline.code`. */
  code: string;
  /** Raised whenever the link format or the page reading changes. */
  version: string;
  /**
   * The address the search page opens in a new tab for ONE flight. A round
   * trip or a multi-city trip opens one such page per flight (see
   * `legQueries` in `src/core/trips.ts`).
   */
  buildSearchUrl(query: LegQuery): string;
  /**
   * How many digits the airline's one-time sign-in code has, when it sends one:
   * United's is 6, Qatar's is 5. Left out means 6 (see `otpLengthFor`). The
   * admin code box shows exactly this many boxes.
   */
  otpLength?: number;
}
