/**
 * Small date helpers for the demo data. They exist so that seed data and
 * simulated captures can be written relative to "now" ("12 minutes ago",
 * "21 days ahead") instead of with fixed dates that would go stale.
 */
import type { IsoDate, IsoDateTime, LocalDateTime } from "@/core/types";

export const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
export const MS_PER_DAY = MINUTES_PER_DAY * MS_PER_MINUTE;

export function minutesAgo(now: Date, minutes: number): IsoDateTime {
  return new Date(now.getTime() - minutes * MS_PER_MINUTE).toISOString();
}

export function daysAgo(now: Date, days: number): IsoDateTime {
  return minutesAgo(now, days * MINUTES_PER_DAY);
}

const twoDigits = (value: number): string => String(value).padStart(2, "0");

/**
 * The calendar day `days` after today, e.g. "2026-12-04". It uses the
 * viewer's own time zone, because "in 21 days" means 21 days on their calendar.
 */
export function calendarDayAhead(now: Date, days: number): IsoDate {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return `${day.getFullYear()}-${twoDigits(day.getMonth() + 1)}-${twoDigits(day.getDate())}`;
}

const ISO_DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * True for a day that exists on the calendar, written like "2026-12-04".
 * "2026-13-01" and "2026-02-30" have the right shape but are not real days.
 */
export function isCalendarDay(text: string): boolean {
  if (!ISO_DATE_SHAPE.test(text)) return false;
  const moment = Date.parse(`${text}T00:00:00Z`);
  if (Number.isNaN(moment)) return false;
  // JavaScript quietly turns 30 February into 2 March; a real day comes back unchanged.
  return new Date(moment).toISOString().slice(0, 10) === text;
}

/** Joins a day and a clock time into a wall-clock time: "2026-12-04" + "18:05". */
export function atTime(day: IsoDate, time: string): LocalDateTime {
  return `${day}T${time}`;
}

/**
 * Moves a wall-clock time forward by some minutes. A wall-clock time has no
 * time zone, so the sum is done as if it were UTC: that way daylight saving
 * time on the viewer's computer can never shift the result.
 */
export function addMinutes(local: LocalDateTime, minutes: number): LocalDateTime {
  const moment = Date.parse(`${local}:00Z`) + minutes * MS_PER_MINUTE;
  return new Date(moment).toISOString().slice(0, 16);
}

/** The calendar day after the given one. */
export function dayAfter(day: IsoDate): IsoDate {
  return addMinutes(atTime(day, "00:00"), MINUTES_PER_DAY).slice(0, 10);
}

/** True when both moments fall on the same calendar day in the viewer's time zone. */
export function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
