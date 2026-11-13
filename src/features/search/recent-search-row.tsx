"use client";

/**
 * One row of "Your recent searches": what was searched and the actions to
 * repeat it.
 */
import { Button } from "@/components/ui/button";
import { formatFlightDate, formatRoute } from "@/core/format";
import type { Search, SearchQuery } from "@/core/types";
import { RelativeTime } from "@/features/shared/relative-time";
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
}

export function RecentSearchRow({
  search,
  airlineName,
  searchable,
  searchAgainQuery,
  now,
  onUseAgain,
}: RecentSearchRowProps) {
  const t = useT();
  const route = formatRoute(search.origin, search.destination);

  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-72">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium text-fg">{route}</span>
          <span className="text-fg-muted tabular-nums">{formatFlightDate(search.date)}</span>
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-sm text-fg-muted">
          <span>{t.common.cabins[search.cabin]}</span>
          <Dot />
          <span className="tabular-nums">
            {plural(search.passengers, t.search.recent.passengers)}
          </span>
          <Dot />
          <span>{airlineName}</span>
          <Dot />
          <RelativeTime value={search.createdAt} now={now} />
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          aria-label={fill(t.search.recent.useAgainFor, { route })}
          onClick={() => onUseAgain(search)}
        >
          {t.search.recent.useAgain}
        </Button>

        {searchable !== null && searchAgainQuery !== null ? (
          <AirlineSearchLink
            searchable={searchable}
            query={searchAgainQuery}
            label={fill(t.search.recent.searchAgainOn, { route, airline: airlineName })}
            size="sm"
          >
            {t.search.recent.searchAgain}
          </AirlineSearchLink>
        ) : null}
      </div>
    </li>
  );
}
