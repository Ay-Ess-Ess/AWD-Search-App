/** Formatter for "12 min. ago" style times. The wording comes from Intl, not from us. */
import type { IsoDateTime } from "../types";
import { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE } from "./iso-date";
import { LOCALE } from "./locale";

const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

const relativeFormat = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto", style: "short" });

/**
 * How long ago (or how far ahead) a moment is, compared with `now`:
 * "now", "12 min. ago", "3 hr. ago", "yesterday", "5 days ago", "in 2 hr.".
 *
 * Parts of a unit are dropped rather than rounded, so 59 minutes and 50
 * seconds reads "59 min. ago" and never jumps ahead to "60 min. ago".
 */
export function formatRelativeTime(value: IsoDateTime, now: Date): string {
  // Negative means the past, positive the future: the sign Intl expects.
  const differenceMs = Date.parse(value) - now.getTime();
  if (Number.isNaN(differenceMs)) return "";

  const minutes = Math.trunc(differenceMs / MS_PER_MINUTE);
  if (minutes === 0) return relativeFormat.format(0, "second");
  if (Math.abs(minutes) < MINUTES_PER_HOUR) return relativeFormat.format(minutes, "minute");

  const hours = Math.trunc(differenceMs / MS_PER_HOUR);
  if (Math.abs(hours) < HOURS_PER_DAY) return relativeFormat.format(hours, "hour");

  const days = Math.trunc(differenceMs / MS_PER_DAY);
  return relativeFormat.format(days, "day");
}
