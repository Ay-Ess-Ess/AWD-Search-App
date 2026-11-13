/**
 * The name of one flight of a trip, as the design writes it above the
 * flight's fields: "Flight" on a one-way trip, "Outbound" and "Return" on a
 * round trip, "Flight 1", "Flight 2" … on a multi-city trip.
 */
import type { TripType } from "@/core/types";
import { fill, type Messages } from "@/i18n";

export function legTitle(t: Messages, tripType: TripType, legIndex: number): string {
  const titles = t.search.form.legTitles;
  switch (tripType) {
    case "one_way":
      return titles.single;
    case "round_trip":
      return legIndex === 0 ? titles.outbound : titles.return;
    case "multi_city":
      return fill(titles.numbered, { number: legIndex + 1 });
  }
}
