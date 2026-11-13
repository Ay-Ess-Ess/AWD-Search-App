"use client";

/**
 * One card of "Recent searches", as in the design: the route in monospaced
 * capitals ("EWR ⇄ LHR" for a round trip), a line of details under it, and
 * "Search again →" on the right. Pressing the card puts the trip back into
 * the form; "Search again" runs the live search again (or, for an airline
 * without live search, opens the airline's own site with the same trip).
 */
import { hasLiveSearch } from "@/core/award-search";
import { formatTripRoute } from "@/core/format";
import type { Search, SearchQuery } from "@/core/types";
import { RelativeTime } from "@/features/shared/relative-time";
import { tripCabinsText, tripDatesText } from "@/features/shared/trip-text";
import { fill, plural, useT } from "@/i18n";
import { AirlineSearchLink } from "./airline-search-link";
import type { SearchableAirline } from "./searchable-airlines";

/** The dot between two facts on one line. Screen readers skip it. */
function Dot() {
  return <span aria-hidden="true">·</span>;
}

export interface RecentSearchRowProps {
  search: Search;
  airlineName: string;
  /** The airline with its site, or null when its award search cannot be opened any more. */
  searchable: SearchableAirline | null;
  /** The trip to search again, or null when its date has passed. */
  searchAgainQuery: SearchQuery | null;
  now: Date;
  onUseAgain: (search: Search) => void;
  onSearchedAgain: (search: Search, searchable: SearchableAirline, query: SearchQuery) => void;
  /** Runs the trip again as a live search (airlines with live search only). */
  onSearchAgainLive: (search: Search, searchable: SearchableAirline, query: SearchQuery) => void;
}

export function RecentSearchRow({
  search,
  airlineName,
  searchable,
  searchAgainQuery,
  now,
  onUseAgain,
  onSearchedAgain,
  onSearchAgainLive,
}: RecentSearchRowProps) {
  const t = useT();
  const route = formatTripRoute(search);

  return (
    <li className="flex min-h-[62px] items-center justify-between gap-3 rounded-field border border-border bg-surface text-fg transition-colors duration-150 hover:border-fg">
      <button
        type="button"
        aria-label={fill(t.search.recent.useAgainFor, { route })}
        onClick={() => onUseAgain(search)}
        className="min-w-0 flex-1 self-stretch rounded-field py-3 pl-3.5 text-left"
      >
        <span className="block font-mono text-[15px] font-bold">{route}</span>
        <span className="mt-0.5 flex flex-wrap gap-x-1.5 text-sm text-fg-muted">
          <span>{t.common.tripTypes[search.tripType]}</span>
          <Dot />
          <span>{tripDatesText(search, t)}</span>
          <Dot />
          <span>{tripCabinsText(search, t)}</span>
          <Dot />
          <span>{plural(search.passengers, t.search.recent.passengers)}</span>
          <Dot />
          <span>{airlineName}</span>
          <Dot />
          <RelativeTime value={search.createdAt} now={now} />
        </span>
      </button>

      <span className="shrink-0 pr-3.5">
        {searchable !== null &&
        searchAgainQuery !== null &&
        hasLiveSearch(searchable.airline.code) ? (
          <button
            type="button"
            aria-label={fill(t.search.recent.searchAgainLive, { route, airline: airlineName })}
            onClick={() => onSearchAgainLive(search, searchable, searchAgainQuery)}
            className="inline-flex min-h-9 items-center gap-1 text-xs whitespace-nowrap text-fg-muted hover:text-fg"
          >
            {t.search.recent.searchAgain}
            <span aria-hidden="true">→</span>
          </button>
        ) : searchable !== null && searchAgainQuery !== null ? (
          <AirlineSearchLink
            searchable={searchable}
            query={searchAgainQuery}
            label={fill(t.search.recent.searchAgainOn, { route, airline: airlineName })}
            variant="text"
            onOpened={(opened, query) => onSearchedAgain(search, opened, query)}
            className="inline-flex min-h-9 items-center gap-1 text-xs whitespace-nowrap text-fg-muted hover:text-fg"
          >
            {t.search.recent.searchAgain}
          </AirlineSearchLink>
        ) : (
          <span className="text-xs whitespace-nowrap text-fg-muted">
            {t.search.recent.datePassed}
          </span>
        )}
      </span>
    </li>
  );
}
