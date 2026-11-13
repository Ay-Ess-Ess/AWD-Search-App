/**
 * Turns United's flight answers into award options (miles and taxes for one
 * passenger, exactly as United shows them). The reading itself lives in
 * src/core/airlines/united-results.ts, shared with `npm run united:read`.
 *
 * null means "United answered, but it could not be read": no flight list
 * at all, or prices that the reader could not make out. A day without
 * flights is an empty list, not null.
 */
import { readUnitedAnswers } from "../../src/core/airlines/united-results";
import type { AwardOption, LegQuery } from "../../src/core/types";

export function readFlights(payloads: unknown[], leg: LegQuery): AwardOption[] | null {
  void leg;
  const reading = readUnitedAnswers(payloads);
  if (!reading.recognized) return null;
  if (reading.productCount > 0 && reading.options.length === 0) return null;
  return reading.options;
}
