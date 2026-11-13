"use client";

/**
 * Admin → Search history: every search the team has run, newest first, with
 * filters for the person, the airline, the route and the day it was run.
 * Only here can somebody see other people's searches; the search page shows
 * each person their own.
 */
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useAirlines, useSearches, useTeam } from "@/data/hooks";
import { LoadError } from "@/features/shell/load-error";
import { plural, useT } from "@/i18n";

import { filterSearches, NO_FILTERS, peopleInHistory, type HistoryFilters } from "./history-filter";
import { HistoryFiltersCard } from "./history-filters-card";
import { HistoryTable } from "./history-table";
import { HistoryTableSkeleton } from "./history-table-skeleton";

/** How many searches are shown at first, and how many "Show more" adds. */
const PAGE_SIZE = 50;

export function SearchHistoryScreen() {
  const t = useT();
  // The data source returns the whole team's searches, newest first, to admins.
  const searches = useSearches();
  // Searches only store ids. The team and airline lists supply the names.
  const team = useTeam();
  const airlines = useAirlines();

  const [filters, setFilters] = useState<HistoryFilters>(NO_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const allSearches = searches.data;
  const matching = useMemo(
    () => filterSearches(allSearches ?? [], filters),
    [allSearches, filters],
  );
  const people = useMemo(
    () => peopleInHistory(allSearches ?? [], team.data ?? []),
    [allSearches, team.data],
  );
  const namesByUserId = useMemo(
    () => new Map((team.data ?? []).map((member) => [member.id, member.name])),
    [team.data],
  );
  const airlineNamesById = useMemo(
    () => new Map((airlines.data ?? []).map((airline) => [airline.id, airline.name])),
    [airlines.data],
  );

  const allLoaded =
    allSearches !== undefined && team.data !== undefined && airlines.data !== undefined;

  function changeFilters(nextFilters: HistoryFilters) {
    setFilters(nextFilters);
    // A new filter gives a new list, which starts again with its first page.
    setVisibleCount(PAGE_SIZE);
  }

  function renderHistory() {
    // Without the names every row would say "Former member", which would be
    // wrong, so the table waits for all three lists.
    const failed = [searches, team, airlines].find((query) => query.isError);
    if (failed !== undefined && failed.error !== null) {
      return (
        <CardBody>
          <LoadError error={failed.error} onRetry={() => failed.refetch()} />
        </CardBody>
      );
    }

    if (!allLoaded) return <HistoryTableSkeleton />;

    if (allSearches.length === 0) {
      return <CardBody className="text-base text-fg-muted">{t.adminSearches.empty}</CardBody>;
    }

    if (matching.length === 0) {
      return <CardBody className="text-base text-fg-muted">{t.adminSearches.noMatches}</CardBody>;
    }

    return (
      <>
        <HistoryTable
          searches={matching.slice(0, visibleCount)}
          namesByUserId={namesByUserId}
          airlineNamesById={airlineNamesById}
        />
        {matching.length > visibleCount ? (
          <div className="flex justify-center border-t border-border p-3">
            <Button onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
              {t.adminSearches.showMore}
            </Button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <>
      <PageHeader title={t.adminSearches.title} description={t.adminSearches.description} />

      <HistoryFiltersCard
        filters={filters}
        people={people}
        airlines={airlines.data ?? []}
        onChange={changeFilters}
      />

      <div className="space-y-2">
        {/* Always on the page, so a screen reader says the new number when a filter changes it. */}
        <p role="status" className="px-1 text-sm text-fg-muted tabular-nums">
          {allLoaded ? plural(matching.length, t.adminSearches.count) : null}
        </p>
        <Card className="p-1">{renderHistory()}</Card>
      </div>
    </>
  );
}
