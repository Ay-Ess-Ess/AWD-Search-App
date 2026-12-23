/**
 * Turns Qatar's flight answers into award options (Avios and cash taxes for one
 * passenger). The reading itself lives in src/core/airlines/qatar-results.ts,
 * shared with `npm run qatar:read`.
 *
 * null means "Qatar answered, but it could not be read": no flight list at all,
 * or prices the reader could not make out. A day without award seats is an
 * empty list, not null. ⚠️ Reader shape is speculative — see qatar-results.ts.
 */
import { readQatarAnswers } from "../../src/core/airlines/qatar-results";
import type { AwardOption, LegQuery } from "../../src/core/types";

export function readFlights(payloads: unknown[], leg: LegQuery): AwardOption[] | null {
  void leg;
  const reading = readQatarAnswers(payloads);
  if (!reading.recognized) return null;
  if (reading.productCount > 0 && reading.options.length === 0) return null;
  return reading.options;
}
