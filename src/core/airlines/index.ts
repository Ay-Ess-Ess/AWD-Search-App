import type { AirlineSite } from "./site";
import { united } from "./united";

/**
 * The airlines the product knows how to open. To add an airline: write its
 * file next to `united.ts`, add it to this list, and add a row for it in the
 * database with the same `code`. An airline without an entry here can be
 * listed in the admin panel but cannot be switched on.
 */
const SITES: readonly AirlineSite[] = [united];

/** The site definition for an airline code, or null when no connector exists yet. */
export function getAirlineSite(code: string): AirlineSite | null {
  return SITES.find((site) => site.code === code) ?? null;
}

export { connectorHealth, IDLE_AFTER_DAYS } from "./health";
export {
  isUnitedFlightAnswer,
  readUnitedAnswers,
  unitedLocalTime,
  type UnitedReading,
} from "./united-results";
export type { AirlineSite } from "./site";
