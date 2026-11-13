"use client";

/**
 * Admin → Audit log, as in the design: every change made in the admin
 * panel, newest first, with area chips, a search box, a count and an
 * "Export CSV" button for what is shown.
 */
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { useAuditLog, useTeam } from "@/data/hooks";
import { LoadError } from "@/features/shell/load-error";
import { fill, plural, useT } from "@/i18n";
import { downloadFile } from "@/lib/download-file";

import { auditCsv } from "./audit-csv";
import { filterAuditEntries, newestFirst, NO_FILTERS, type AuditFilters } from "./audit-filter";
import { AuditFilterRow } from "./audit-filters";
import { AuditTable } from "./audit-table";
import { AuditTableSkeleton } from "./audit-table-skeleton";

/** How many entries are shown at first, and how many "Show more" adds. */
const PAGE_SIZE = 50;

export function AuditScreen() {
  const t = useT();
  const toast = useToast();
  const auditLog = useAuditLog();
  // The log only stores user ids. The team list supplies the names.
  const team = useTeam();

  const [filters, setFilters] = useState<AuditFilters>(NO_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const namesByUserId = useMemo(
    () => new Map((team.data ?? []).map((member) => [member.id, member.name])),
    [team.data],
  );
  // The log can grow long, so it is sorted and filtered only when the log or
  // the filters change, not on every render.
  const sortedEntries = useMemo(() => newestFirst(auditLog.data ?? []), [auditLog.data]);
  const matchingEntries = useMemo(
    () => filterAuditEntries(sortedEntries, filters, namesByUserId),
    [sortedEntries, filters, namesByUserId],
  );

  const bothLoaded = auditLog.data !== undefined && team.data !== undefined;

  function changeFilters(nextFilters: AuditFilters) {
    setFilters(nextFilters);
    // A new filter gives a new list, which starts again with its first page.
    setVisibleCount(PAGE_SIZE);
  }

  function exportCsv() {
    downloadFile(
      "milepost-audit-log.csv",
      auditCsv(matchingEntries, namesByUserId, t),
      "text/csv;charset=utf-8",
    );
    toast.show({ title: plural(matchingEntries.length, t.adminAudit.exported), tone: "success" });
  }

  function renderLog() {
    if (auditLog.isPending || team.isPending) return <AuditTableSkeleton />;

    if (auditLog.isError || team.isError) {
      // Without the team list every row would say "Former member", which would
      // be wrong, so the log waits for the names.
      return (
        <div className="p-4">
          <LoadError
            error={auditLog.error ?? team.error}
            onRetry={() => {
              if (auditLog.isError) auditLog.refetch();
              if (team.isError) team.refetch();
            }}
          />
        </div>
      );
    }

    if (sortedEntries.length === 0) {
      return <p className="px-4 py-7 text-center text-fg-muted">{t.adminAudit.empty}</p>;
    }
    if (matchingEntries.length === 0) {
      return <p className="px-4 py-7 text-center text-fg-muted">{t.adminAudit.noMatches}</p>;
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
      <PageHeader
        title={t.adminAudit.title}
        description={t.adminAudit.description}
        actions={
          <Button disabled={!bothLoaded || matchingEntries.length === 0} onClick={exportCsv}>
            {t.adminAudit.exportCsv}
          </Button>
        }
      />

      <AuditFilterRow filters={filters} onChange={changeFilters} />

      {/*
        role="status" makes a screen reader say the new number when a filter
        changes it. The paragraph is always on the page, because only changes
        inside an existing status area are announced.
      */}
      <p role="status" className="text-sm text-fg-muted tabular-nums">
        {bothLoaded
          ? fill(plural(sortedEntries.length, t.adminAudit.count), {
              shown: matchingEntries.length,
            })
          : null}
      </p>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {renderLog()}
      </div>
    </>
  );
}
