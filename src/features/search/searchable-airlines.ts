/**
 * Which airlines the Search page can open: an airline needs to be switched
 * on AND to have a site definition (the code that builds its search link).
 */
import { getAirlineSite, type AirlineSite } from "@/core/airlines";
import type { Airline } from "@/core/types";

/** An airline together with the definition of its own site. */
export interface SearchableAirline {
  airline: Airline;
  site: AirlineSite;
}

/** The airline with its site, or null when its award search cannot be opened. */
export function toSearchableAirline(airline: Airline): SearchableAirline | null {
  if (!airline.enabled) return null;

  const site = getAirlineSite(airline.code);
  if (site === null) return null;

  return { airline, site };
}

/** Every airline whose award search can be opened, in the order of the list. */
export function searchableAirlines(airlines: readonly Airline[]): SearchableAirline[] {
  const searchable: SearchableAirline[] = [];
  for (const airline of airlines) {
    const entry = toSearchableAirline(airline);
    if (entry !== null) searchable.push(entry);
  }
  return searchable;
}
