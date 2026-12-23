import type { AwardOption, CurrencyCode, LocalDateTime } from "../types";

/**
 * Air Canada (Aeroplan): how to read its award results.
 *
 * STATUS — SKELETON, NOT YET FUNCTIONAL. Unlike United, Aeroplan's award
 * availability answer shape is not known yet: Air Canada forces a member login
 * before any award search, exposes no public deep link, and actively blocks
 * award-search tools, so the answer has to be captured from a real signed-in
 * search before this reader can be written. One unconfirmed lead from public
 * reverse-engineering projects: the availability JSON arrives on an endpoint
 * whose URL contains "polldapi" on www.aircanada.com.
 *
 * To finish it: turn capture on in the worker (see worker/aircanada), run one
 * real search, then fill in the traversal in `readAirCanadaAnswers` from the
 * saved answer — exactly how `united-results.ts` was finalized. Until then this
 * reports `recognized: false`, and the connector stays a safe stub so the
 * shared worker loop treats Air Canada as "not ready" rather than crashing.
 *
 * The public shape (`AirCanadaReading`, the "leave out any fare whose miles OR
 * taxes can't be read" rule) deliberately mirrors `united-results.ts`, so
 * finishing this is a mechanical fill-in, not a redesign.
 */

export interface AirCanadaReading {
  /** True when at least one answer holds Aeroplan's flight list. */
  recognized: boolean;
  /** Flights Aeroplan listed. */
  flightCount: number;
  /** Fare options with at least one price. */
  productCount: number;
  /** One option per flight and fare whose miles and taxes were read. */
  options: AwardOption[];
  /** The first fare that could not be read, for spotting a change in Aeroplan's format. */
  firstUnread: Record<string, unknown> | null;
}

/**
 * Aeroplan prices taxes in CAD on the .com site; used only when an answer names
 * no currency. (Confirm against a real capture — the member's point of sale may
 * change this.)
 */
export const AIR_CANADA_SITE_CURRENCY: CurrencyCode = "CAD";

function text(value: unknown): string | null {
  if (typeof value === "string" && value.trim() !== "") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

/** "2026-12-13T06:00[:00]" or "2026-12-13 06:00" → "2026-12-13T06:00". Format unconfirmed. */
export function airCanadaLocalTime(value: unknown): LocalDateTime | null {
  const raw = text(value);
  if (raw === null) return null;
  const iso = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(raw);
  return iso ? `${iso[1]}T${iso[2]}` : null;
}

/**
 * True when a JSON answer looks like Aeroplan's flight list.
 * TODO(capture): detect Aeroplan's availability container (United uses
 * `data.Trips[].Flights[]`). Unknown until a real signed-in search is captured.
 */
export function isAirCanadaFlightAnswer(payload: unknown): boolean {
  void payload;
  return false;
}

/**
 * Reads every Aeroplan award answer for one search. Never throws on odd input.
 *
 * TODO(capture): implement from a real Aeroplan response, mirroring
 * `readUnitedAnswers`:
 *   1. find the flight list;
 *   2. per flight read the route (origin/destination/times/segments/stops);
 *   3. per fare read cabin, miles, taxes, award label, seats, promo;
 *   4. leave out any fare whose miles OR taxes can't be read (a missing tax
 *      would show a cash price that is too low) and record it in `firstUnread`.
 */
export function readAirCanadaAnswers(payloads: readonly unknown[]): AirCanadaReading {
  void payloads;
  return {
    recognized: false,
    flightCount: 0,
    productCount: 0,
    options: [],
    firstUnread: null,
  };
}
