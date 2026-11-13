"use client";

/**
 * The list of the search history, in the style of the design's audit log:
 * when it was searched, who searched, the route in monospaced capitals
 * ("EWR ⇄ LHR" for a round trip), and the trip details (trip type, flight
 * days, cabin, travellers, airline).
 */
import { formatShortDateTime, formatTripRoute } from "@/core/format";
import type { Id, Search } from "@/core/types";
import { tripCabinsText, tripDatesText } from "@/features/shared/trip-text";
import { plural, useT } from "@/i18n";

export function HistoryTable({
  searches,
  namesByUserId,
  airlineNamesById,
}: {
  searches: readonly Search[];
  /** The names of the people on the team today, by user id. */
  namesByUserId: ReadonlyMap<Id, string>;
  airlineNamesById: ReadonlyMap<Id, string>;
}) {
  const t = useT();

  return (
    <ul aria-label={t.adminSearches.title}>
      {searches.map((search) => (
        <li
          key={search.id}
          className="-mt-px flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-border px-4 py-[11px] text-[0.875rem] min-[860px]:grid min-[860px]:grid-cols-[110px_128px_168px_minmax(0,1fr)]"
        >
          <time
            dateTime={search.createdAt}
            className="flex-[0_0_118px] font-mono text-[13px] font-medium text-fg-muted"
          >
            {formatShortDateTime(search.createdAt)}
          </time>
          {/* Somebody who has left the team is no longer in the team list. */}
          <span className="flex-[0_0_128px] font-bold">
            {namesByUserId.get(search.userId) ?? t.common.unknownPerson}
          </span>
          {/* A long multi-city route wraps between airports. */}
          <span className="flex-[0_1_168px] font-mono font-bold">{formatTripRoute(search)}</span>
          <span className="min-w-0 flex-[1_1_260px] text-fg-muted">
            <span className="text-fg">{tripDatesText(search, t, true)}</span>
            {" · "}
            {t.common.tripTypes[search.tripType]}
            {" · "}
            {tripCabinsText(search, t)}
            {" · "}
            {plural(search.passengers, t.search.recent.passengers)}
            {" · "}
            {airlineNamesById.get(search.airlineId) ?? t.adminSearches.unknownAirline}
          </span>
        </li>
      ))}
    </ul>
  );
}
