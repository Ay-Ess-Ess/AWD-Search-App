"use client";

/**
 * Admin → Audit log: every change made in the admin panel, newest first,
 * with filters for the action, the person, a text and a date range.
 */
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useAuditLog, useTeam } from "@/data/hooks";
import { LoadError } from "@/features/shell/load-error";
import { plural, useT } from "@/i18n";

import {
  filterAuditEntries,
  newestFirst,
  NO_FILTERS,
  peopleInLog,
  type AuditFilters,
} from "./audit-filter";
import { AuditFiltersCard } from "./audit-filters-card";
import { AuditTable } from "./audit-table";
import { AuditTableSkeleton } from "./audit-table-skeleton";

/** How many entries are shown at first, and how many "Show more" adds. */
const PAGE_SIZE = 50;

export function AuditScreen() {
  const t = useT();
  const auditLog = useAuditLog();
  // The log only stores user ids. The team list supplies the names.
  const team = useTeam();

  const [filters, setFilters] = useState<AuditFilters>(NO_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // The log can grow long, so it is sorted and filtered only when the log or
  // the filters change, not on every render.
  const sortedEntries = useMemo(() => newestFirst(auditLog.data ?? []), [auditLog.data]);
  const matchingEntries = useMemo(
    () => filterAuditEntries(sortedEntries, filters),
    [sortedEntries, filters],
  );
  const people = useMemo(
    () => peopleInLog(sortedEntries, team.data ?? []),
    [sortedEntries, team.data],
  );
  const namesByUserId = useMemo(
    () => new Map((team.data ?? []).map((member) => [member.id, member.name])),
    [team.data],
  );

  const bothLoaded = auditLog.data !== undefined && team.data !== undefined;

  function changeFilters(nextFilters: AuditFilters) {
    setFilters(nextFilters);
    // A new filter gives a new list, which starts again with its first page.
    setVisibleCount(PAGE_SIZE);
  }

  function renderLog() {
    if (auditLog.isPending || team.isPending) return <AuditTableSkeleton />;

    if (auditLog.isError) {
      return (
        <CardBody>
          <LoadError error={auditLog.error} onRetry={() => auditLog.refetch()} />
        </CardBody>
      );
    }

    // Without the team list every row would say "Former member", which would
    // be wrong, so the log waits for the names.
    if (team.isError) {
      return (
        <CardBody>
          <LoadError error={team.error} onRetry={() => team.refetch()} />
        </CardBody>
      );
    }

    if (sortedEntries.length === 0) {
      return <CardBody className="text-base text-fg-muted">{t.adminAudit.empty}</CardBody>;
    }

    if (matchingEntries.length === 0) {
      return <CardBody className="text-base text-fg-muted">{t.adminAudit.noMatches}</CardBody>;
    }

    return (
      <>
        <AuditTable
          entries={matchingEntries.slice(0, visibleCount)}
          namesByUserId={namesByUserId}
        />
        {matchingEntries.length > visibleCount ? (
          <div className="flex justify-center border-t border-border p-3">
            <Button onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
              {t.adminAudit.showMore}
            </Button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <>
      <PageHeader title={t.adminAudit.title} description={t.adminAudit.description} />

      <AuditFiltersCard filters={filters} people={people} onChange={changeFilters} />

      <div className="space-y-2">
        {/*
          role="status" makes a screen reader say the new number when a filter
          changes it. The paragraph is always on the page, because only changes
          inside an existing status area are announced.
        */}
        <p role="status" className="px-1 text-sm text-fg-muted tabular-nums">
          {bothLoaded ? plural(matchingEntries.length, t.adminAudit.count) : null}
        </p>

        {/*
          The small padding keeps the grey header row of the table clear of the
          card's rounded corners, and leaves room for the focus outline of the
          table's scroll box.
        */}
        <Card className="p-1">{renderLog()}</Card>
      </div>
    </>
  );
}
