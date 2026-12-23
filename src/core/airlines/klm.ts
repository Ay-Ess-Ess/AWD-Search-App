import type { LegQuery } from "../types";
import type { AirlineSite } from "./site";

/**
 * KLM (Flying Blue): the entry to its award ("Book with miles") search.
 *
 * The user asked for KLM "like United", but it turns out to work like Air Canada,
 * not United: Flying Blue forces a member sign-in before any award search, shows
 * no confirmed per-flight deep link (the award search is a single-page app you
 * reach from "Book with miles" after logging in), and Flying Blue has cut off
 * pre-login award-search tools (e.g. Seats.aero). So there is no public URL that
 * pre-fills one flight's origin, destination and date. `buildSearchUrl` returns
 * the award-search entry page, used two ways: the search worker (worker/klm)
 * opens it to carry the signed-in session, and the "open on KLM" button sends a
 * person there to search by hand.
 *
 * The entry is the KLM home page, which carries the "Book a flight" widget (a
 * deeper `/en-us/book-a-flight` path 404s — confirmed against a real capture).
 * KLM blocks replaying its award GraphQL call directly (a per-request in-browser
 * proof-of-work token guards it), so the worker signs in and drives the widget,
 * reading the answer the SPA fetches. Version 0.2.0: the results reader is backed
 * by a real signed-in capture (klm-results.ts), and the widget selectors
 * (worker/klm/page-verdict.ts) are confirmed from a captured widget DOM. This is
 * the only place to fix the entry URL when it moves.
 *
 * The cabin is deliberately not sent: the results page lists cabins, and the
 * cabin chosen on our search form is kept with the search.
 */
const SEARCH_ENTRY = "https://www.klm.com";

export const klm: AirlineSite = {
  code: "klm",
  version: "0.2.0",

  buildSearchUrl(query: LegQuery): string {
    // Flying Blue has no confirmed per-flight deep link (see file header): the
    // worker fills origin/destination/date/passengers into the SPA form itself,
    // so there are no query parameters to add here yet.
    void query;
    return SEARCH_ENTRY;
  },
};
