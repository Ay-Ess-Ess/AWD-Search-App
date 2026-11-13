"use client";

/**
 * The bottom row of the search panel: the state of the browser extension on
 * the left and, on the right, one lime button per airline whose award search
 * can be opened ("Search on United →").
 */
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { SearchQuery } from "@/core/types";
import { useAirlines } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { ExtensionNotice } from "@/features/shared/extension-notice";
import { LoadError } from "@/features/shell/load-error";
import { fill, useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";
import { AirlineSearchLink } from "./airline-search-link";
import { searchableAirlines } from "./searchable-airlines";

export interface AirlineButtonsProps {
  /** The trip from the form, or null while the form is not valid. */
  query: SearchQuery | null;
  /** Called when an airline is clicked while the trip is incomplete. */
  onIncomplete: () => void;
}

export function AirlineButtons({ query, onIncomplete }: AirlineButtonsProps) {
  const t = useT();
  const airlines = useAirlines();
  const canManageAirlines = useCan("airlines.manage");

  function renderButtons() {
    if (airlines.isError) {
      return <LoadError error={airlines.error} onRetry={() => airlines.refetch()} />;
    }
    if (airlines.data === undefined) {
      // Still loading: a block the size of one airline button.
      return <Skeleton className="h-13 w-full max-w-80 rounded-field" />;
    }

    const searchable = searchableAirlines(airlines.data);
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

    return searchable.map((entry) => (
      <AirlineSearchLink
        key={entry.airline.id}
        searchable={entry}
        query={query}
        label={fill(t.search.airlines.openOn, { airline: entry.airline.name })}
        variant="primary"
        size="lg"
        onIncomplete={onIncomplete}
        className="max-w-80 flex-[1_1_220px] rounded-field tracking-[-0.01em]"
      >
        {fill(t.search.airlines.searchOn, { airline: entry.airline.name })}
      </AirlineSearchLink>
    ));
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div className="min-w-0 flex-[1_1_320px]">
        <ExtensionNotice showWhenReady />
      </div>
      <div className="ml-auto flex flex-[1_1_220px] flex-wrap justify-end gap-2">
        {renderButtons()}
      </div>
    </div>
  );
}
