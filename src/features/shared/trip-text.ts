/**
 * How a trip is described in one line in the lists of searches (recent
 * searches on the Search page, Search history in the admin panel), as in the
 * design: "Round trip · Thu 10 Dec – Thu 17 Dec · Business".
 */
import { formatDayLabel } from "@/core/format";
import type { SearchQuery } from "@/core/types";
import { fill, plural, type Messages } from "@/i18n";

/**
 * The days of the trip: "Thu 10 Dec" for one way, "Thu 10 Dec – Thu 17 Dec"
 * for a round trip and "3 flights from Thu 10 Dec" for a multi-city trip.
 */
export function tripDatesText(query: SearchQuery, t: Messages, withYear = false): string {
  const [first] = query.legs;
  const last = query.legs[query.legs.length - 1];
  if (first === undefined || last === undefined) return "";

  const firstDay = formatDayLabel(first.date, withYear);
  switch (query.tripType) {
    case "one_way":
      return firstDay;
    case "round_trip":
      return fill(t.common.trip.dateRange, {
        from: firstDay,
        to: formatDayLabel(last.date, withYear),
      });
    case "multi_city":
      return fill(plural(query.legs.length, t.common.trip.flightsFrom), { date: firstDay });
  }
}

/** The cabin of the trip, or each different cabin in the order flown: "Business / Economy". */
export function tripCabinsText(query: SearchQuery, t: Messages): string {
  const cabins = new Set(query.legs.map((leg) => leg.cabin));
  return [...cabins].map((cabin) => t.common.cabins[cabin]).join(" / ");
}
