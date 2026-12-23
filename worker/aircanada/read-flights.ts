/**
 * Turns Air Canada's flight answers into award options (miles and cash taxes for
 * one passenger). The reading itself lives in
 * src/core/airlines/air-canada-results.ts, shared with `npm run aircanada:read`.
 *
 * null means "Air Canada answered, but it could not be read": no flight list at
 * all, or prices the reader could not make out. A day without award seats is an
 * empty list, not null. ⚠️ The reader recognizes nothing until a real Aeroplan
 * capture is studied — see air-canada-results.ts.
 */
import { readAirCanadaAnswers } from "../../src/core/airlines/air-canada-results";
import type { AwardOption, LegQuery } from "../../src/core/types";

export function readFlights(payloads: unknown[], leg: LegQuery): AwardOption[] | null {
  void leg;
  const reading = readAirCanadaAnswers(payloads);
  if (!reading.recognized) return null;
  if (reading.productCount > 0 && reading.options.length === 0) return null;
  return reading.options;
}
