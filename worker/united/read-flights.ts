/**
 * Turns United's flight answers into award options (miles and taxes for one
 * passenger, exactly as United shows them).
 *
 * Not written yet: the reader has to be built against a real answer from a
 * signed-in search (run the worker with UNITED_WORKER_CAPTURE=1), never from
 * a guess of United's format. Until then every search reports "unreadable".
 */
import type { AwardOption, LegQuery } from "../../src/core/types";

export function readFlights(payloads: unknown[], leg: LegQuery): AwardOption[] | null {
  void payloads;
  void leg;
  return null;
}
