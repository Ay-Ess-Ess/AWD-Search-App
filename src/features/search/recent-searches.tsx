"use client";

/**
 * Block C of the Search page: the signed-in person's latest searches, each
 * with the actions to repeat it. Other people's searches are only shown in
 * the admin panel (Search history).
 */
import { useId } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import type { Airline, IsoDate, Search } from "@/core/types";
import { useAirlines, useSearches } from "@/data/hooks";
import { useCurrentUser } from "@/features/auth/auth-provider";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { RecentSearchRow } from "./recent-search-row";
import { ownRecentSearches, searchAgainQuery } from "./recent-search-helpers";
import { toSearchableAirline } from "./searchable-airlines";

/** How many placeholder rows stand in for the list while it loads. */
const SKELETON_ROWS = ["first", "second", "third"] as const;

export interface RecentSearchesProps {
  now: Date;
  /** The viewer's current day, to tell whether a flight date has passed. */
  today: IsoDate;
  /** Puts the values of a search back into the trip form. */
  onUseAgain: (search: Search) => void;
}

export function RecentSearches({ now, today, onUseAgain }: RecentSearchesProps) {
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
        />
      );
    }

    const error = searches.error ?? airlines.error;
    if (error !== null) {
      return (
        <div className="p-4">
          <LoadError error={error} onRetry={retry} />
        </div>
      );
    }

    return <RecentSearchesSkeleton />;
  }

  return (
    // The section is named by its heading, so screen readers list it as a region.
    <Card aria-labelledby={headingId}>
      <div className="border-b border-border px-4 py-3">
        <h2 id={headingId} className="text-base font-semibold text-fg">
          {t.search.recent.heading}
        </h2>
      </div>
      {renderContent()}
    </Card>
  );
}

function RecentSearchList({
  searches,
  airlines,
  now,
  today,
  onUseAgain,
}: RecentSearchesProps & {
  searches: readonly Search[];
  airlines: readonly Airline[];
}) {
  const t = useT();
  const user = useCurrentUser();

  const recent = ownRecentSearches(searches, user.id);
  if (recent.length === 0) {
    return <p className="px-4 py-6 text-sm text-fg-muted">{t.search.recent.empty}</p>;
  }

  return (
    <ul className="divide-y divide-border">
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
          />
        );
      })}
    </ul>
  );
}

/** Grey blocks in the shape of the rows: two lines of text and the buttons. */
function RecentSearchesSkeleton() {
  const t = useT();

  return (
    <div className="divide-y divide-border">
      <VisuallyHidden role="status">{t.common.states.loading}</VisuallyHidden>
      {SKELETON_ROWS.map((row) => (
        <div key={row} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div className="min-w-0 flex-1 basis-72 space-y-1.5">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-7 w-44" />
        </div>
      ))}
    </div>
  );
}
