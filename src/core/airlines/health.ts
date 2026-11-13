/** Works out how an airline's connector is doing from its last success and last failure. */
import type { Airline, ConnectorHealth } from "../types";

/** A connector with no successful read for this many days is shown as idle. */
export const IDLE_AFTER_DAYS = 7;

const MS_PER_DAY = 86_400_000;

/**
 * - "unknown": the connector never reported anything;
 * - "error":   its latest report is a failure;
 * - "idle":    it last worked 7 days ago or longer;
 * - "ok":      it worked recently.
 */
export function connectorHealth(airline: Airline, now: Date): ConnectorHealth {
  const { lastOkAt, lastErrorAt } = airline;

  if (lastOkAt === null) {
    return lastErrorAt === null ? "unknown" : "error";
  }

  const lastOkTime = Date.parse(lastOkAt);
  // A failure only counts while nothing has succeeded after it.
  if (lastErrorAt !== null && Date.parse(lastErrorAt) > lastOkTime) return "error";

  const idleFrom = lastOkTime + IDLE_AFTER_DAYS * MS_PER_DAY;
  return now.getTime() >= idleFrom ? "idle" : "ok";
}
