import { airCanada } from "./air-canada";
import { klm } from "./klm";
import { qatar } from "./qatar";
import type { AirlineSite } from "./site";
import { united } from "./united";

/**
 * The airlines the product knows how to open. To add an airline: write its
 * file next to `united.ts`, add it to this list (one line per airline), and add
 * a row for it in the database with the same `code`. An airline without an entry
 * here can be listed in the admin panel but cannot be switched on.
 */
const SITES: readonly AirlineSite[] = [
  united,
  qatar,
  airCanada,
  klm,
];

/** The site definition for an airline code, or null when no connector exists yet. */
export function getAirlineSite(code: string): AirlineSite | null {
  return SITES.find((site) => site.code === code) ?? null;
}

/** How many digits the airline's one-time sign-in code has (6 unless its site says otherwise). */
export function otpLengthFor(code: string): number {
  return getAirlineSite(code)?.otpLength ?? 6;
}

export { connectorHealth, IDLE_AFTER_DAYS } from "./health";
export {
  isUnitedFlightAnswer,
  readUnitedAnswers,
  unitedLocalTime,
  type UnitedReading,
} from "./united-results";
export {
  isQatarFlightAnswer,
  readQatarAnswers,
  qatarLocalTime,
  type QatarReading,
} from "./qatar-results";
export {
  isAirCanadaFlightAnswer,
  readAirCanadaAnswers,
  airCanadaLocalTime,
  type AirCanadaReading,
} from "./air-canada-results";
export {
  isKlmFlightAnswer,
  readKlmAnswers,
  klmLocalTime,
  type KlmReading,
} from "./klm-results";
export type { AirlineSite } from "./site";
