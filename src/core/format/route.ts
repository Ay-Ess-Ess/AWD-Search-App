/** Formatter for a route between two airports. */
import type { AirportCode } from "../types";

/** "EWR" and "LHR" become "EWR → LHR". */
export function formatRoute(origin: AirportCode, destination: AirportCode): string {
  return `${origin} → ${destination}`;
}
