/**
 * Airport search for the From / To autocomplete.
 *
 * Everything here is a pure function: the airport list is passed in, nothing
 * is loaded or remembered between calls (apart from a small speed-up cache).
 */
import { metroAirport, metroForQuery } from "./metros";
import { toSearchText, toSearchWords } from "./normalize";
import type { Airport } from "./types";

/** How well an airport matches the query. A lower number is a better match. */
const RANK_EXACT_CODE = 0;
/** A metro code ("NYC") naming this airport's city: just after a real code match. */
const RANK_METRO = 0.5;
const RANK_CODE_PREFIX = 1;
const RANK_CITY_PREFIX = 2;
const RANK_WORD_PREFIX = 3;
const RANK_SUBSTRING = 4;

const DEFAULT_LIMIT = 8;

/** The plain (lower-case, accent-free) texts of one airport that a query is compared with. */
interface SearchKeys {
  code: string;
  city: string;
  /** The city, or the airport name when the city is unknown. Used for A to Z ordering. */
  sortName: string;
  /** Every word of the code, the city and the name. */
  words: string[];
}

/**
 * Preparing the keys of several thousand airports on every keystroke would be
 * wasted work, so they are kept per airport object. A WeakMap lets the keys
 * disappear together with the airport list when it is no longer used.
 */
const searchKeysCache = new WeakMap<Airport, SearchKeys>();

function searchKeysOf(airport: Airport): SearchKeys {
  const cached = searchKeysCache.get(airport);
  if (cached !== undefined) return cached;

  const code = airport.code.toLowerCase();
  const city = toSearchText(airport.city);
  const nameWords = toSearchWords(airport.name);
  const keys: SearchKeys = {
    code,
    city,
    sortName: city === "" ? nameWords.join(" ") : city,
    // The code counts as a word so that "Newark (EWR" still finds Newark
    // when somebody edits a label that was filled in earlier.
    words: [code, ...toSearchWords(airport.city), ...nameWords],
  };
  searchKeysCache.set(airport, keys);
  return keys;
}

/** Returns the rank of the airport for this query, or null when it does not match. */
function matchRank(
  keys: SearchKeys,
  queryText: string,
  queryWords: readonly string[],
): number | null {
  if (keys.code === queryText) return RANK_EXACT_CODE;
  if (keys.code.startsWith(queryText)) return RANK_CODE_PREFIX;
  if (keys.city.startsWith(queryText)) return RANK_CITY_PREFIX;

  // From here on every word of the query must be found, so that "new york"
  // does not match Newark just because of "new".
  const everyWordIsInsideAWord = queryWords.every((queryWord) =>
    keys.words.some((word) => word.includes(queryWord)),
  );
  if (!everyWordIsInsideAWord) return null;

  // A label that was filled in earlier, such as "Agra (AGR)", spells out the
  // code. That airport must stay on top: without this rule a large airport
  // that merely has "Agramonte" in its name would be listed above Agra.
  if (queryWords.includes(keys.code)) return RANK_EXACT_CODE;

  const everyWordStartsAWord = queryWords.every((queryWord) =>
    keys.words.some((word) => word.startsWith(queryWord)),
  );
  return everyWordStartsAWord ? RANK_WORD_PREFIX : RANK_SUBSTRING;
}

interface RankedAirport {
  airport: Airport;
  keys: SearchKeys;
  rank: number;
}

/** Best rank first, then large airports, then A to Z by city. */
function compareRanked(a: RankedAirport, b: RankedAirport): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  if (a.airport.large !== b.airport.large) return a.airport.large ? -1 : 1;
  if (a.keys.sortName !== b.keys.sortName) return a.keys.sortName < b.keys.sortName ? -1 : 1;
  // Airports of one city (JFK, LGA) get a fixed order, so the list never jumps around.
  if (a.keys.code !== b.keys.code) return a.keys.code < b.keys.code ? -1 : 1;
  return 0;
}

/**
 * Finds the airports that match what the user typed, best matches first.
 *
 * Upper and lower case and accents do not matter. The order is: the exact
 * code, codes that start with the query, cities that start with it, airports
 * where a word of the city or name starts with it, and finally airports that
 * merely contain it. An empty query returns no airports.
 *
 * A query of several words must match with all of its words. When one of
 * them is the airport's code, as in the label "Newark (EWR)", that airport
 * counts as an exact code match.
 */
export function searchAirports(
  airports: readonly Airport[],
  query: string,
  limit: number = DEFAULT_LIMIT,
): Airport[] {
  const queryWords = toSearchWords(query);
  if (queryWords.length === 0 || limit <= 0) return [];
  const queryText = queryWords.join(" ");

  // The city a query points at by code ("NYC") or by name ("New York"). Its
  // airports are gathered together even when some, like Newark for New York,
  // match neither the typed city nor the code on their own.
  const metro = metroForQuery(queryText);
  const metroCodes = metro?.airports ?? null;

  const matches: RankedAirport[] = [];
  for (const airport of airports) {
    const keys = searchKeysOf(airport);
    let rank = matchRank(keys, queryText, queryWords);
    // A query that names a city means the person wants that city's airports, so
    // they lead even over a weaker match somewhere else ("chi" → Chicago, not
    // Chiang Mai) and are grouped together. An exact code match (rank 0) wins.
    if (metroCodes?.includes(airport.code)) rank = Math.min(rank ?? RANK_METRO, RANK_METRO);
    if (rank !== null) matches.push({ airport, keys, rank });
  }

  matches.sort(compareRanked);
  const ranked = matches.map((match) => match.airport);

  // An "all airports" row leads the city's group, the way United's own list
  // offers the whole city before its single airports.
  const allAirports = metro ? metroAirport(metro.code) : null;
  const result = allAirports ? [allAirports, ...ranked] : ranked;
  return result.slice(0, limit);
}

/** Looks up one airport by its code ("ewr" and "EWR" both work), or returns null. */
export function findAirport(airports: readonly Airport[], code: string): Airport | null {
  const wanted = code.trim().toUpperCase();
  if (wanted === "") return null;
  return airports.find((airport) => airport.code.toUpperCase() === wanted) ?? null;
}

/** The short text shown for a chosen airport: "Newark (EWR)", or "New York (all airports)". */
export function airportLabel(airport: Airport): string {
  // A few airports have no city in the source data. The name is the next best thing.
  const place = airport.city.trim() === "" ? airport.name : airport.city;
  if (airport.allAirports) return `${place} (all airports)`;
  return `${place} (${airport.code})`;
}
