/**
 * Calendar arithmetic on days written as "YYYY-MM-DD" and months written as
 * "YYYY-MM", for the date picker. Everything runs in UTC on the text itself,
 * so a day never shifts with the viewer's time zone. Nothing here reads the
 * clock.
 */
import type { IsoDate } from "../types";
import { MS_PER_DAY, utcDayStart } from "./iso-date";

/** A calendar month, e.g. "2026-12". */
export type IsoMonth = string;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function fromUtc(time: number): IsoDate {
  const date = new Date(time);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** "2026-12-10" belongs to "2026-12". */
export function monthOf(day: IsoDate): IsoMonth {
  return day.slice(0, 7);
}

/** The day `count` days after `day` (before it when negative). */
export function addDays(day: IsoDate, count: number): IsoDate {
  const start = utcDayStart(day);
  if (start === null) return day;
  return fromUtc(start + count * MS_PER_DAY);
}

/** The month `count` months after `month`. */
export function addMonths(month: IsoMonth, count: number): IsoMonth {
  const year = Number(month.slice(0, 4));
  const index = Number(month.slice(5, 7)) - 1 + count;
  const date = new Date(Date.UTC(year, index, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
}

/** The same day of the month in another month, cut to that month's last day. */
export function sameDayInMonth(day: IsoDate, month: IsoMonth): IsoDate {
  const days = daysOfMonth(month);
  const wanted = Number(day.slice(8, 10));
  return days[Math.min(wanted, days.length) - 1] ?? `${month}-01`;
}

/** Every day of a month, in order. */
export function daysOfMonth(month: IsoMonth): IsoDate[] {
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5, 7)) - 1;
  const count = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => `${month}-${pad(index + 1)}`);
}

/** 0 for Monday up to 6 for Sunday: the calendar's weeks start on Monday. */
export function weekdayFromMonday(day: IsoDate): number {
  const start = utcDayStart(day);
  if (start === null) return 0;
  return (new Date(start).getUTCDay() + 6) % 7;
}

/** True when `day` lies between `min` and `max` (both included; "" means no limit). */
export function isDayInRange(day: IsoDate, min: IsoDate | "", max: IsoDate | ""): boolean {
  // Days written as "YYYY-MM-DD" sort correctly as plain text.
  return (min === "" || day >= min) && (max === "" || day <= max);
}
