import type { LegQuery } from "../types";
import type { AirlineSite } from "./site";

/**
 * Air Canada (Aeroplan): the entry to its award ("book with points") search.
 *
 * Unlike United, Aeroplan has NO confirmed per-flight deep link. Its award
 * search is a single-page app behind a required member login, and Air Canada
 * actively blocks award-search tools, so there is no public URL that pre-fills
 * one flight's origin, destination and date. `buildSearchUrl` therefore returns
 * the award-search entry page: the search worker (worker/aircanada) signs in and
 * fills the form itself, and the "open on Air Canada" button sends a person to
 * the right place to search by hand.
 *
 * Provisional, version 0.1.0: confirm/refine the exact URL against the first
 * real signed-in run (the live search may sit behind a different path once the
 * member is signed in). This is the only place to fix it when it moves.
 *
 * The cabin is deliberately not sent: Aeroplan lists cabins on the results page,
 * and the cabin chosen on our search form is kept with the search.
 */
const SEARCH_ENTRY = "https://www.aircanada.com/us/en/aco/home/aeroplan/redeem/air-canada.html";

export const airCanada: AirlineSite = {
  code: "aircanada",
  version: "0.1.0",

  buildSearchUrl(query: LegQuery): string {
    // Aeroplan has no confirmed per-flight deep link (see file header): the
    // worker fills origin/destination/date/passengers into the SPA form itself,
    // so there are no query parameters to add here yet.
    void query;
    return SEARCH_ENTRY;
  },
};
