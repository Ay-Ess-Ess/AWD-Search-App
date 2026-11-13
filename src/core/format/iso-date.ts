/**
 * Helpers for calendar days written as "YYYY-MM-DD". They work on the text
 * itself and on UTC, so a day never shifts with the viewer's time zone.
 */
import type { IsoDate } from "../types";

export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 3_600_000;
export const MS_PER_DAY = 86_400_000;

/** Matches the day at the start of "2026-12-01" and of "2026-12-01T18:05". */
const LEADING_DAY = /^(\d{4})-(\d{2})-(\d{2})/;
const WHOLE_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * UTC midnight (in milliseconds) of the calendar day at the start of the text,
 * or null when the text does not start with a real day.
 */
export function utcDayStart(value: string): number | null {
  const match = LEADING_DAY.exec(value);
  if (match === null) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const time = Date.UTC(year, month - 1, day);

  // Date.UTC quietly turns "February 30" into "March 2". Reading the parts
  // back tells us whether the day really exists.
  const date = new Date(time);
  const isSameDay =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isSameDay ? time : null;
}

/** True for a real calendar day written exactly as "YYYY-MM-DD". */
export function isValidIsoDate(value: string): boolean {
  return WHOLE_DAY.test(value) && utcDayStart(value) !== null;
}

/**
 * The LOCAL calendar day of a Date, e.g. "2026-11-13". Used for "today" and
 * for default form values, where the viewer's own day is what matters.
 */
export function toIsoDate(date: Date): IsoDate {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
