/**
 * The filtering of the search history: which searches match what the admin
 * chose above the table, and who can be chosen in the "Person" filter.
 *
 * Plain functions without React, so they can be tested on their own.
 */
import { toIsoDate } from "@/core/format";
import { tripAirports } from "@/core/trips";
import type { Id, IsoDate, Search, User } from "@/core/types";

/** What the admin chose. `null` and "" mean: this filter is not in use. */
export interface HistoryFilters {
  userId: Id | null;
  airlineId: Id | null;
  /** Airport codes, looked for among every airport of the trip, e.g. "lhr" or "EWR-LHR". */
  route: string;
  /** First day to show, as "2026-11-13", or "" for no limit. */
  dateFrom: IsoDate | "";
  /** Last day to show (that whole day is included), or "" for no limit. */
  dateTo: IsoDate | "";
}

export const NO_FILTERS: HistoryFilters = {
  userId: null,
  airlineId: null,
  route: "",
  dateFrom: "",
  dateTo: "",
};

/**
 * True when the trip goes from, to or through every code the admin typed. Codes are
 * separated by anything that is not a letter, so "EWR-LHR", "ewr lhr" and
 * "LHR" all work; a part of a code ("LH") matches too.
 */
function matchesRoute(search: Search, route: string): boolean {
  const parts = route
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean);
  const airports = tripAirports(search);
  return parts.every((part) => airports.some((airport) => airport.includes(part)));
}

function matchesDates(search: Search, dateFrom: string, dateTo: string): boolean {
  if (dateFrom === "" && dateTo === "") return true;
  // The filter is about the day on the admin's own calendar, the same day the
  // "Searched" column prints, so the moment is turned into a LOCAL day.
  // Days written as "2026-11-13" sort correctly as plain text.
  const day = toIsoDate(new Date(search.createdAt));
  if (dateFrom !== "" && day < dateFrom) return false;
  if (dateTo !== "" && day > dateTo) return false;
  return true;
}

/** The searches that pass every filter in use, in the order they came in. */
export function filterSearches(searches: readonly Search[], filters: HistoryFilters): Search[] {
  return searches.filter((search) => {
    if (filters.userId !== null && search.userId !== filters.userId) return false;
    if (filters.airlineId !== null && search.airlineId !== filters.airlineId) return false;
    if (!matchesRoute(search, filters.route)) return false;
    return matchesDates(search, filters.dateFrom, filters.dateTo);
  });
}

/** Somebody who searched. The name is null when they have left the team since. */
export interface HistoryPerson {
  userId: Id;
  name: string | null;
  searchCount: number;
}

/**
 * Everybody who appears in the history, once each, with their number of
 * searches: people still on the team first, sorted by name, then the people
 * who have left.
 */
export function peopleInHistory(
  searches: readonly Search[],
  team: readonly User[],
): HistoryPerson[] {
  const namesById = new Map(team.map((member) => [member.id, member.name]));
  const counts = new Map<Id, number>();
  for (const search of searches) {
    counts.set(search.userId, (counts.get(search.userId) ?? 0) + 1);
  }

  const people = [...counts].map(([userId, searchCount]) => ({
    userId,
    name: namesById.get(userId) ?? null,
    searchCount,
  }));

  return people.sort((first, second) => {
    if (first.name === null || second.name === null) {
      // Former members (no name) go last; their order among themselves is kept.
      return Number(first.name === null) - Number(second.name === null);
    }
    return first.name.localeCompare(second.name);
  });
}
