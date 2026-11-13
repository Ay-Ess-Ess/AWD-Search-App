/**
 * The rules of a trip: how many flights each trip type has, how the return
 * flight of a round trip follows from the outbound one, and how a trip is
 * split into the one-flight searches an airline's site is opened with.
 *
 * Pure functions on plain data, shared by the search form, the data source
 * and (later) the API.
 */
import type { AirportCode, LegQuery, SearchQuery, TripLeg, TripType } from "./types";

/** The most flights a multi-city trip can have (the design's "maxFlights"). */
export const MAX_TRIP_LEGS = 5;

/** How many flights a trip of each type has, at least and at most. */
export const LEG_COUNT_LIMITS: Readonly<Record<TripType, { min: number; max: number }>> = {
  one_way: { min: 1, max: 1 },
  round_trip: { min: 2, max: 2 },
  multi_city: { min: 2, max: MAX_TRIP_LEGS },
};

/** True when a trip of this type can have this many flights. */
export function hasValidLegCount(tripType: TripType, legCount: number): boolean {
  const { min, max } = LEG_COUNT_LIMITS[tripType];
  return legCount >= min && legCount <= max;
}

/** True when `back` flies between the same two airports as `out`, the other way round. */
export function fliesBack(out: Pick<TripLeg, "origin" | "destination">, back: typeof out): boolean {
  return back.origin === out.destination && back.destination === out.origin;
}

/**
 * One search per flight, each with the trip's travellers. Airlines price
 * award flights one direction at a time, so every flight of a round trip or
 * a multi-city trip is opened on the airline's site as its own search.
 */
export function legQueries(query: SearchQuery): LegQuery[] {
  return query.legs.map((leg) => ({ ...leg, passengers: query.passengers }));
}

/** Every airport of the trip, in the order they are flown, each once. */
export function tripAirports(query: Pick<SearchQuery, "legs">): AirportCode[] {
  const airports = query.legs.flatMap((leg) => [leg.origin, leg.destination]);
  return [...new Set(airports)];
}

function sameLeg(a: TripLeg, b: TripLeg): boolean {
  return (
    a.origin === b.origin &&
    a.destination === b.destination &&
    a.date === b.date &&
    a.cabin === b.cabin
  );
}

/** True when two searches ask for exactly the same trip. */
export function sameTrip(a: SearchQuery, b: SearchQuery): boolean {
  return (
    a.tripType === b.tripType &&
    a.passengers === b.passengers &&
    a.legs.length === b.legs.length &&
    a.legs.every((leg, index) => sameLeg(leg, b.legs[index]))
  );
}
