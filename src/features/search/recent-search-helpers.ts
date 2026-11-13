/**
 * Pure helpers for the "Your recent searches" list: which searches are
 * listed, and whether a search can be run again.
 */
import type { Id, IsoDate, Search, SearchQuery } from "@/core/types";
import { searchQuerySchema } from "@/core/validation";

export const RECENT_SEARCH_LIMIT = 8;

/** The searches of one person, newest first, cut to the length of the list. */
export function ownRecentSearches(
  searches: readonly Search[],
  userId: Id,
  limit: number = RECENT_SEARCH_LIMIT,
): Search[] {
  return searches
    .filter((search) => search.userId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}

/**
 * The trip of an earlier search, ready to be searched again, or null when it
 * no longer passes the form checks. In practice that means the flight date
 * has passed: the airline would only answer with an error page.
 */
export function searchAgainQuery(search: Search, today: IsoDate): SearchQuery | null {
  const result = searchQuerySchema(today).safeParse({
    origin: search.origin,
    destination: search.destination,
    date: search.date,
    cabin: search.cabin,
    passengers: search.passengers,
  });
  return result.success ? result.data : null;
}
