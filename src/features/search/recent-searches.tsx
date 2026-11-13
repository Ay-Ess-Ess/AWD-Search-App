"use client";

/**
 * Block C of the Search page: the signed-in person's latest searches, each
 * with the actions to repeat it. Other people's searches are only shown in
 * the admin panel (Search history).
 */
import { useId } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import type { Airline, IsoDate, Search, SearchQuery } from "@/core/types";
import { useAirlines, useSearches } from "@/data/hooks";
import { useCurrentUser } from "@/features/auth/auth-provider";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { RecentSearchRow } from "./recent-search-row";
import { ownRecentSearches, searchAgainQuery } from "./recent-search-helpers";
import { toSearchableAirline, type SearchableAirline } from "./searchable-airlines";

/** How many placeholder rows stand in for the list while it loads. */
const SKELETON_ROWS = ["first", "second", "third"] as const;

export interface RecentSearchesProps {
  now: Date;
  /** The viewer's current day, to tell whether a flight date has passed. */
  today: IsoDate;
  /** Puts the values of a search back into the trip form. */
  onUseAgain: (search: Search) => void;
  /** Called when "Search again" opened the first flight of a search. */
  onSearchedAgain: (search: Search, searchable: SearchableAirline, query: SearchQuery) => void;
  /** Called when "Search again" should run a live search. */
  onSearchAgainLive: (search: Search, searchable: SearchableAirline, query: SearchQuery) => void;
}

export function RecentSearches({
  now,
  today,
  onUseAgain,
  onSearchedAgain,
  onSearchAgainLive,
}: RecentSearchesProps) {
  const t = useT();
  const headingId = useId();
  const searches = useSearches();
  const airlines = useAirlines();

  function retry() {
    searches.refetch();
    airlines.refetch();
  }

  function renderContent() {
    // Data that is already here stays on screen even when a later refresh
    // fails; the error only replaces the list when there is nothing to show.
    if (searches.data !== undefined && airlines.data !== undefined) {
      return (
        <RecentSearchList
          searches={searches.data}
          airlines={airlines.data}
          now={now}
          today={today}
          onUseAgain={onUseAgain}
          onSearchedAgain={onSearchedAgain}
          onSearchAgainLive={onSearchAgainLive}
        />
      );
    }

    const error = searches.error ?? airlines.error;
    if (error !== null) {
      return <LoadError error={error} onRetry={retry} />;
    }

    return <RecentSearchesSkeleton />;
  }

  return (
    // The section is named by its heading, so screen readers list it as a region.
    <section aria-labelledby={headingId} className="mt-[clamp(30px,5vw,52px)]">
      <h2 id={headingId} className="section-title mb-2.5">
        {t.search.recent.heading}
      </h2>
      {renderContent()}
    </section>
  );
}

function RecentSearchList({
  searches,
  airlines,
  now,
  today,
  onUseAgain,
  onSearchedAgain,
  onSearchAgainLive,
}: RecentSearchesProps & {
  searches: readonly Search[];
  airlines: readonly Airline[];
}) {
  const t = useT();
  const user = useCurrentUser();

  const recent = ownRecentSearches(searches, user.id);
  if (recent.length === 0) {
    return (
      <p className="rounded-field border border-dashed border-border px-3.5 py-5 text-sm text-fg-muted">
        {t.search.recent.empty}
      </p>
    );
  }

  return (
    <ul className="grid gap-2 min-[760px]:grid-cols-2">
      {recent.map((search) => {
        // The airline can be gone (deleted) or switched off since the search was run.
        const airline = airlines.find((candidate) => candidate.id === search.airlineId);
        return (
          <RecentSearchRow
            key={search.id}
            search={search}
            airlineName={airline?.name ?? t.search.recent.unknownAirline}
            searchable={airline === undefined ? null : toSearchableAirline(airline)}
            searchAgainQuery={searchAgainQuery(search, today)}
            now={now}
            onUseAgain={onUseAgain}
            onSearchedAgain={onSearchedAgain}
            onSearchAgainLive={onSearchAgainLive}
          />
        );
      })}
    </ul>
  );
}

/** Grey blocks in the shape of the cards. */
function RecentSearchesSkeleton() {
  const t = useT();

  return (
    <div className="grid gap-2 min-[760px]:grid-cols-2">
      <VisuallyHidden role="status">{t.common.states.loading}</VisuallyHidden>
      {SKELETON_ROWS.map((row) => (
        <Skeleton key={row} className="h-[62px] w-full rounded-field" />
      ))}
    </div>
  );
}
