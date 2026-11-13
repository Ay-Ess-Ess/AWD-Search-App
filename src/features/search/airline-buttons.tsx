"use client";

/**
 * The bottom row of the search panel. On the right, one lime button per
 * airline: "Search United →" runs the airline's award search live on our
 * search computer and shows the results under the form; an airline without
 * live search opens its own site in a new tab ("Search on … →"). On the left,
 * for live search, a short note and a quiet link to the airline's own site;
 * otherwise the state of the browser extension.
 */
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { hasLiveSearch } from "@/core/award-search";
import type { Airline, SearchQuery } from "@/core/types";
import { useAirlines } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { ExtensionNotice } from "@/features/shared/extension-notice";
import { LoadError } from "@/features/shell/load-error";
import { fill, useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";
import { AirlineSearchLink } from "./airline-search-link";
import { searchableAirlines, type SearchableAirline } from "./searchable-airlines";

const BUTTON_CLASSES = "max-w-80 flex-[1_1_220px] rounded-field tracking-[-0.01em]";

export interface AirlineButtonsProps {
  /** The trip from the form, or null while the form is not valid. */
  query: SearchQuery | null;
  /** Called when an airline is clicked while the trip is incomplete. */
  onIncomplete: () => void;
  /** Called when an airline's own search opens in a new tab (with the first flight of the trip). */
  onOpened: (searchable: SearchableAirline, query: SearchQuery) => void;
  /** Called when a live search starts. */
  onLiveSearch: (airline: Airline, query: SearchQuery) => void;
  /** True while a live search runs. */
  liveBusy: boolean;
}

export function AirlineButtons({
  query,
  onIncomplete,
  onOpened,
  onLiveSearch,
  liveBusy,
}: AirlineButtonsProps) {
  const t = useT();
  const airlines = useAirlines();
  const canManageAirlines = useCan("airlines.manage");
  const searchable = airlines.data === undefined ? [] : searchableAirlines(airlines.data);
  const live = searchable.find((entry) => hasLiveSearch(entry.airline.code));

  function renderButtons() {
    if (airlines.isError) {
      return <LoadError error={airlines.error} onRetry={() => airlines.refetch()} />;
    }
    if (airlines.data === undefined) {
      // Still loading: a block the size of one airline button.
      return <Skeleton className="h-13 w-full max-w-80 rounded-field" />;
    }

    if (searchable.length === 0) {
      return (
        <EmptyState
          className="py-4"
          title={t.search.airlines.noneTitle}
          description={t.search.airlines.noneBody}
          action={
            canManageAirlines ? (
              <ButtonLink href={ROUTES.manageAirlines}>{t.search.airlines.noneAction}</ButtonLink>
            ) : undefined
          }
        />
      );
    }

    return searchable.map((entry) => {
      const name = entry.airline.name;
      if (hasLiveSearch(entry.airline.code)) {
        return (
          <Button
            key={entry.airline.id}
            variant="primary"
            size="lg"
            loading={liveBusy}
            aria-label={fill(t.search.live.searchLabel, { airline: name })}
            onClick={() => (query === null ? onIncomplete() : onLiveSearch(entry.airline, query))}
            className={BUTTON_CLASSES}
          >
            {fill(t.search.live.search, { airline: name })}
            <span aria-hidden="true">→</span>
          </Button>
        );
      }
      return (
        <AirlineSearchLink
          key={entry.airline.id}
          searchable={entry}
          query={query}
          label={fill(t.search.airlines.openOn, { airline: name })}
          variant="primary"
          size="lg"
          onIncomplete={onIncomplete}
          onOpened={onOpened}
          className={BUTTON_CLASSES}
        >
          {fill(t.search.airlines.searchOn, { airline: name })}
        </AirlineSearchLink>
      );
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div className="min-w-0 flex-[1_1_320px]">
        {live === undefined ? (
          <ExtensionNotice showWhenReady />
        ) : (
          <p className="text-sm text-fg-muted">
            {fill(t.search.live.note, { airline: live.airline.name })}{" "}
            <AirlineSearchLink
              searchable={live}
              query={query}
              label={fill(t.search.live.openSiteLabel, { airline: live.airline.name })}
              variant="text"
              onIncomplete={onIncomplete}
              onOpened={onOpened}
              className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-fg underline underline-offset-2 hover:no-underline"
            >
              {fill(t.search.live.openSite, { airline: live.airline.name })}
            </AirlineSearchLink>
          </p>
        )}
      </div>
      <div className="ml-auto flex flex-[1_1_220px] flex-wrap justify-end gap-2">
        {renderButtons()}
      </div>
    </div>
  );
}
