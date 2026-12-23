/**
 * Turns KLM's flight answers into award options (miles and cash taxes for one
 * passenger). The reading itself lives in src/core/airlines/klm-results.ts,
 * shared with `npm run klm:read`.
 *
 * null means "KLM answered, but it could not be read": no flight list at all, or
 * prices the reader could not make out. A day without award seats is an empty
 * list, not null. ⚠️ The reader recognizes nothing until a real Flying Blue
 * capture is studied — see klm-results.ts.
 */
import { readKlmAnswers } from "../../src/core/airlines/klm-results";
import type { AwardOption, LegQuery } from "../../src/core/types";

export function readFlights(payloads: unknown[], leg: LegQuery): AwardOption[] | null {
  void leg;
  const reading = readKlmAnswers(payloads);
  if (!reading.recognized) return null;
  if (reading.productCount > 0 && reading.options.length === 0) return null;
  return reading.options;
}
