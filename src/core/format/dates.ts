/**
 * Formatters for flight dates and times.
 *
 * Flight times are wall-clock times at an airport. They are read straight from
 * the text (or formatted in UTC) so they look the same for every viewer, in
 * any time zone. Only `formatDateTime` uses the viewer's own time zone.
 */
import type { IsoDate, IsoDateTime, LocalDateTime } from "../types";
import { MS_PER_DAY, utcDayStart } from "./iso-date";
import { LOCALE } from "./locale";

const flightDateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const shortDateFormat = new Intl.DateTimeFormat(LOCALE, {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** No time zone here on purpose: this one shows the viewer's own clock. */
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  // "h23" counts midnight as 00:05. Plain `hour12: false` can print 24:05.
  hourCycle: "h23",
});

/** The parts of "Thu 10 Dec 2026", the way the search form writes a day. */
const dayLabelFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "December 2026", the title of a calendar month. */
const monthTitleFormat = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "Thursday, 10 December 2026", what a screen reader says for a day in the calendar. */
const spokenDayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "13 Nov, 08:12" on the viewer's own clock, as the admin lists write a moment. */
const shortDateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "Friday 13 November 2026", the date under the dashboard title. */
const longDayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Finds the "18:05" in "2026-12-01T18:05". */
const TIME_OF_DAY = /T(\d{2}:\d{2})/;

/** "2026-12-01" or "2026-12-01T18:05" becomes "Tue, Dec 1, 2026". */
export function formatFlightDate(value: IsoDate | LocalDateTime): string {
  const dayStart = utcDayStart(value);
  // Text we cannot read is shown as it is: better than a crash or a wrong day.
  if (dayStart === null) return value;
  return flightDateFormat.format(dayStart);
}

/**
 * "2026-12-10" becomes "Thu 10 Dec 2026", or "Thu 10 Dec" without the year.
 * This is how the search form and the recent searches write a day.
 */
export function formatDayLabel(value: IsoDate | LocalDateTime, withYear = true): string {
  const dayStart = utcDayStart(value);
  if (dayStart === null) return value;
  const parts = dayLabelFormat.formatToParts(dayStart);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  const words = [part("weekday"), part("day"), part("month")];
  if (withYear) words.push(part("year"));
  return words.join(" ");
}

/** "2026-12" or "2026-12-10" becomes "December 2026". */
export function formatMonthTitle(value: string): string {
  const dayStart = utcDayStart(value.length === 7 ? `${value}-01` : value);
  if (dayStart === null) return value;
  return monthTitleFormat.format(dayStart);
}

/** "2026-12-10" becomes "Thursday, 10 December 2026". */
export function formatSpokenDay(value: IsoDate): string {
  const dayStart = utcDayStart(value);
  if (dayStart === null) return value;
  return spokenDayFormat.format(dayStart);
}

/** "2026-12-01" or "2026-12-01T18:05" becomes "Dec 1". */
export function formatShortDate(value: IsoDate | LocalDateTime): string {
  const dayStart = utcDayStart(value);
  if (dayStart === null) return value;
  return shortDateFormat.format(dayStart);
}

/** "2026-12-01T18:05" becomes "18:05". Empty when the text has no time. */
export function formatTimeOfDay(value: LocalDateTime): string {
  const match = TIME_OF_DAY.exec(value);
  return match === null ? "" : match[1];
}

/**
 * How many calendar days after departure the flight lands: 0 for the same
 * day, 1 for the next day. It can be -1 when a flight crosses the date line
 * eastwards, because both times are local to their own airport.
 */
export function dayOffset(departsAt: LocalDateTime, arrivesAt: LocalDateTime): number {
  const departureDay = utcDayStart(departsAt);
  const arrivalDay = utcDayStart(arrivesAt);
  if (departureDay === null || arrivalDay === null) return 0;
  return Math.round((arrivalDay - departureDay) / MS_PER_DAY);
}

/** A moment as "13 Nov, 14:05" on the viewer's clock. */
export function formatShortDateTime(value: IsoDateTime): string {
  const time = Date.parse(value);
  if (Number.isNaN(time)) return value;
  const parts = shortDateTimeFormat.formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return `${part("day")} ${part("month")}, ${part("hour")}:${part("minute")}`;
}

/** A day on the viewer's calendar as "Friday 13 November 2026". */
export function formatLongDay(date: Date): string {
  return longDayFormat.format(date).replace(",", "");
}

/** A moment such as "2026-11-13T14:05:00.000Z" as "Nov 13, 2026, 14:05" on the viewer's clock. */
export function formatDateTime(value: IsoDateTime): string {
  const time = Date.parse(value);
  if (Number.isNaN(time)) return value;
  return dateTimeFormat.format(time);
}
