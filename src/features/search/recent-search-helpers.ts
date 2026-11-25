/**
 * Pure helpers for the "Your recent searches" list: which searches are
 * listed, and whether a search can be run again.
 */
import type { Id, IsoDate, Search, SearchQuery } from "@/core/types";
import { searchQuerySchema } from "@/core/validation";

export const RECENT_SEARCH_LIMIT = 8;

/**
 * A fingerprint of what a search looks for, so two runs of the same trip count
 * as one in the list: the airline, the trip type, the travellers and every
 * flight (airports, day and cabin).
 */
function tripSignature(search: Search): string {
  const legs = search.legs
    .map((leg) => `${leg.origin}>${leg.destination}@${leg.date}/${leg.cabin}`)
    .join("|");
  return `${search.airlineId}·${search.tripType}·${search.passengers}·${legs}`;
}

/**
 * The searches of one person, newest first, cut to the length of the list.
 *
 * A search that repeats an earlier one is shown once, at its most recent
 * place: running the same trip again moves it to the top rather than adding a
 * second row. Duplicates are dropped before the limit, so the list still fills
 * with as many distinct searches as it can hold.
 */
export function ownRecentSearches(
  searches: readonly Search[],
  userId: Id,
  limit: number = RECENT_SEARCH_LIMIT,
): Search[] {
  const mine = searches
    .filter((search) => search.userId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const seen = new Set<string>();
  const unique: Search[] = [];
  for (const search of mine) {
    const signature = tripSignature(search);
    if (seen.has(signature)) continue;
    seen.add(signature);
    unique.push(search);
  }
  return unique.slice(0, limit);
}

/**
 * The trip of an earlier search, ready to be searched again, or null when it
 * no longer passes the form checks. In practice that means the day of a
 * flight has passed: the airline would only answer with an error page.
 */
export function searchAgainQuery(search: Search, today: IsoDate): SearchQuery | null {
  const result = searchQuerySchema(today).safeParse({
    tripType: search.tripType,
    legs: search.legs,
    passengers: search.passengers,
  });
  return result.success ? result.data : null;
}
