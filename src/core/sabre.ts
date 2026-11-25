/**
 * Formats an award option's segments the way a Sabre air itinerary line reads,
 * so an agent can copy the trip and sell it segment by segment in Sabre:
 *
 *   1 TP 248S 15JUN T LAXLIS SS1  445P 1145A 16JUN W
 *   2 TP 900H 16JUN W LISATH SS1  930P 340A 17JUN Q
 *
 * Each line is: segment number, carrier, flight number + booking class,
 * departure date and Sabre day-of-week, the city pair, the sell status with
 * the seat count (SS1), departure and arrival clock times, and the arrival
 * date and day-of-week. Pure functions only — no airline reading here.
 */
import type { FlightSegment, LocalDateTime } from "./types";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
/** Sabre's day-of-week letters, Sunday first to line up with getUTCDay(). */
const DAY_CODES = ["S", "M", "T", "W", "Q", "F", "J"];

interface TimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function partsOf(value: LocalDateTime): TimeParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  return { year: +year, month: +month, day: +day, hour: +hour, minute: +minute };
}

/** "2027-06-15T16:45" → "15JUN". */
export function sabreDate(value: LocalDateTime): string {
  const parts = partsOf(value);
  if (parts === null) return "";
  return `${String(parts.day).padStart(2, "0")}${MONTHS[parts.month - 1] ?? ""}`;
}

/** "2027-06-15T16:45" → "T" (Tuesday), in Sabre's day-of-week letters. */
export function sabreDayCode(value: LocalDateTime): string {
  const parts = partsOf(value);
  if (parts === null) return "";
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return DAY_CODES[weekday] ?? "";
}

/** "2027-06-15T16:45" → "445P"; midnight is "1230A", noon "1200P". */
export function sabreTime(value: LocalDateTime): string {
  const parts = partsOf(value);
  if (parts === null) return "";
  const suffix = parts.hour < 12 ? "A" : "P";
  const hour12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  return `${hour12}${String(parts.minute).padStart(2, "0")}${suffix}`;
}

/** One Sabre itinerary line for a segment (`index` is zero-based; `seats` ≥ 1). */
export function sabreSegmentLine(segment: FlightSegment, index: number, seats: number): string {
  const number = String(index + 1).padStart(2, " ");
  const bookingClass = segment.bookingClass ?? "";
  const pair = `${segment.origin}${segment.destination}`;
  const sell = `SS${Math.max(1, Math.round(seats))}`;
  return (
    `${number} ${segment.carrier} ${segment.flightNumber}${bookingClass} ` +
    `${sabreDate(segment.departsAt)} ${sabreDayCode(segment.departsAt)} ` +
    `${pair} ${sell}  ` +
    `${sabreTime(segment.departsAt)} ${sabreTime(segment.arrivesAt)} ` +
    `${sabreDate(segment.arrivesAt)} ${sabreDayCode(segment.arrivesAt)}`
  );
}

/** The whole trip as Sabre itinerary lines, one per segment, ready to copy. */
export function sabreItinerary(segments: readonly FlightSegment[], seats: number): string {
  return segments.map((segment, index) => sabreSegmentLine(segment, index, seats)).join("\n");
}
