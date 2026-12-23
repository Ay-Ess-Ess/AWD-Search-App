/**
 * The airline connector registry. One worker runs every airline; the search and
 * sign-in loops (worker/search.ts, worker/sign-in.ts) look a connector up by
 * `account.airlineCode` and drive the airline through it.
 *
 * To add an airline: implement `AirlineConnector` in `worker/<airline>/` and add
 * one line to the list below. Nothing else in the shared loops changes.
 */
import { aircanadaConnector } from "../aircanada";
import { klmConnector } from "../klm";
import { qatarConnector } from "../qatar";
import { unitedConnector } from "../united";
import type { AirlineConnector } from "./types";

const CONNECTORS: readonly AirlineConnector[] = [
  unitedConnector,
  qatarConnector,
  aircanadaConnector,
  klmConnector,
];

/** The connector for an airline code, or null when the worker has none for it. */
export function connectorFor(code: string): AirlineConnector | null {
  return CONNECTORS.find((connector) => connector.code === code) ?? null;
}

export type { AirlineConnector } from "./types";
