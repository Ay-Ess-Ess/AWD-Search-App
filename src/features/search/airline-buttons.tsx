"use client";

/**
 * The bottom row of the search panel. On the right, a selector of which
 * airlines to search live on our search computer — every airline at once or
 * just one — and a single lime "Search" button that runs it; the results appear
 * under the form. Airlines without live search keep their own "Search on … →"
 * button, which opens their site in a new tab. On the left, for live search, a
 * short note and a quiet link to the airline's own site.
 */
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { hasLiveSearch } from "@/core/award-search";
import type { Airline, SearchQuery } from "@/core/types";
import { useAirlines } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { LoadError } from "@/features/shell/load-error";
import { fill, useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";
import { AirlineScope } from "./airline-scope";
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
  /** Called when a live search starts, with the airlines to search (one, or all). */
  onLiveSearch: (airlines: Airline[], query: SearchQuery) => void;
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
  const texts = t.search.live;
  const airlines = useAirlines();
  const canManageAirlines = useCan("airlines.manage");
  const searchable = airlines.data === undefined ? [] : searchableAirlines(airlines.data);
  const liveEntries = searchable.filter((entry) => hasLiveSearch(entry.airline.code));
  const openEntries = searchable.filter((entry) => !hasLiveSearch(entry.airline.code));
  const multiLive = liveEntries.length > 1;

  // Which airlines a live search covers: every live airline by default, or any
  // mix the person ticks. `selected` holds the ticked ids; null means "all".
  const [selected, setSelected] = useState<string[] | null>(null);
  const liveIds = liveEntries.map((entry) => entry.airline.id);
  const picked = (selected ?? liveIds).filter((id) => liveIds.includes(id));
  // Fall back to "all" if a saved pick no longer matches any live airline.
  const checkedIds = picked.length === 0 ? liveIds : picked;
  const allSelected = checkedIds.length === liveIds.length;
  const targets = liveEntries
    .filter((entry) => checkedIds.includes(entry.airline.id))
    .map((entry) => entry.airline);
  const chosen =
    checkedIds.length === 1
      ? liveEntries.find((entry) => entry.airline.id === checkedIds[0])
      : undefined;
  // Whether the button searches every airline (only meaningful with more than one).
  const searchAll = allSelected && multiLive;
  // The airline the note and its "open site" link name when not searching all.
  const noteEntry = chosen ?? liveEntries[0];

  const scopeSummary = allSelected
    ? texts.scope.all
    : checkedIds.length === 1
      ? (chosen?.airline.name ?? texts.scope.all)
      : fill(texts.scope.some, { count: checkedIds.length });

  function toggleAirline(airlineId: string) {
    const next = checkedIds.includes(airlineId)
      ? checkedIds.filter((id) => id !== airlineId)
      : [...checkedIds, airlineId];
    // Keep at least one airline ticked; "All airlines" widens again.
    if (next.length === 0) return;
    setSelected(next.length === liveIds.length ? null : next);
  }

  function onlyAirline(airlineId: string) {
    setSelected([airlineId]);
  }

  function selectAllAirlines() {
    setSelected(null);
  }

  function handleLiveSearch() {
    if (query === null) {
      onIncomplete();
      return;
    }
    onLiveSearch(targets, query);
  }

  function renderRight() {
    if (airlines.isError) {
      return <LoadError error={airlines.error} onRetry={() => airlines.refetch()} />;
    }
    if (airlines.data === undefined) {
      // Still loading: a block the size of one airline button.
      return <Skeleton className="h-13 w-full max-w-80 self-end rounded-field" />;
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

    return (
      <>
        {multiLive ? (
          <div className="flex justify-end">
            <AirlineScope
              airlines={liveEntries.map((entry) => ({
                id: entry.airline.id,
                name: entry.airline.name,
              }))}
              checkedIds={checkedIds}
              allSelected={allSelected}
              onToggle={toggleAirline}
              onOnly={onlyAirline}
              onSelectAll={selectAllAirlines}
              summary={scopeSummary}
              label={texts.scope.label}
              allLabel={texts.scope.all}
              onlyLabel={texts.scope.only}
              onlyAria={texts.scope.onlyFor}
              align="end"
              className="w-full max-w-80"
            />
          </div>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          {liveEntries.length > 0 ? (
            <Button
              variant="primary"
              size="lg"
              loading={liveBusy}
              aria-label={
                searchAll
                  ? texts.scope.searchAllLabel
                  : fill(texts.searchLabel, { airline: noteEntry?.airline.name ?? "" })
              }
              onClick={handleLiveSearch}
              className={BUTTON_CLASSES}
            >
              {searchAll
                ? texts.scope.searchAll
                : fill(texts.search, { airline: noteEntry?.airline.name ?? "" })}
              <span aria-hidden="true">→</span>
            </Button>
          ) : null}
          {openEntries.map((entry) => (
            <AirlineSearchLink
              key={entry.airline.id}
              searchable={entry}
              query={query}
              label={fill(t.search.airlines.openOn, { airline: entry.airline.name })}
              variant="primary"
              size="lg"
              onIncomplete={onIncomplete}
              onOpened={onOpened}
              className={BUTTON_CLASSES}
            >
              {fill(t.search.airlines.searchOn, { airline: entry.airline.name })}
            </AirlineSearchLink>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div className="min-w-0 flex-[1_1_320px]">
        {noteEntry !== undefined ? (
          searchAll ? (
            <p className="text-sm text-fg-muted">{texts.noteAll}</p>
          ) : (
            <p className="text-sm text-fg-muted">
              {fill(texts.note, { airline: noteEntry.airline.name })}{" "}
              <AirlineSearchLink
                searchable={noteEntry}
                query={query}
                label={fill(texts.openSiteLabel, { airline: noteEntry.airline.name })}
                variant="text"
                onIncomplete={onIncomplete}
                onOpened={onOpened}
                className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-fg underline underline-offset-2 hover:no-underline"
              >
                {fill(texts.openSite, { airline: noteEntry.airline.name })}
              </AirlineSearchLink>
            </p>
          )
        ) : null}
      </div>
      <div className="ml-auto flex flex-[1_1_320px] flex-col items-stretch gap-2.5">
        {renderRight()}
      </div>
    </div>
  );
}
