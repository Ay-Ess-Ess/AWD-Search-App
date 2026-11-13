/** Formatters for the route of a flight or a whole trip. */
import type { AirportCode, SearchQuery } from "../types";

/** "EWR" and "LHR" become "EWR → LHR". */
export function formatRoute(origin: AirportCode, destination: AirportCode): string {
  return `${origin} → ${destination}`;
}

/**
 * The route of a whole trip, as the design writes it:
 * - one way:    "EWR → LHR"
 * - round trip: "EWR ⇄ LHR"
 * - multi-city: "SFO → NRT → SIN → SFO", with " / " where a flight leaves
 *   from another airport than the one the flight before landed at
 *   ("IAD → FRA / MUC → IAD").
 */
export function formatTripRoute(query: Pick<SearchQuery, "tripType" | "legs">): string {
  const [first, ...rest] = query.legs;
  if (first === undefined) return "";
  if (query.tripType === "round_trip") return `${first.origin} ⇄ ${first.destination}`;

  let route = formatRoute(first.origin, first.destination);
  let landedAt = first.destination;
  for (const leg of rest) {
    route +=
      leg.origin === landedAt
        ? ` → ${leg.destination}`
        : ` / ${formatRoute(leg.origin, leg.destination)}`;
    landedAt = leg.destination;
  }
  return route;
}
