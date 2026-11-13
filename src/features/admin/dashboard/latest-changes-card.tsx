"use client";

/**
 * The "Latest changes" card of the admin dashboard: the five newest entries
 * of the audit log, with a link to the full log.
 */
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { useAuditLog, useTeam } from "@/data/hooks";
import { RelativeTime } from "@/features/shared/relative-time";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

import { CardListSkeleton } from "./card-list-skeleton";
import { LATEST_CHANGES_LIMIT, latestAuditEntries } from "./dashboard-data";

export function LatestChangesCard({ now }: { now: Date }) {
  const t = useT();
  const audit = useAuditLog();
  // An audit entry only stores the id of the person, so the team list is
  // needed to show a name.
  const team = useTeam();
  const texts = t.adminDashboard.changes;

  function retryFailedRequests() {
    if (audit.isError) audit.refetch();
    if (team.isError) team.refetch();
  }

  function renderEntries() {
    // Waiting for both lists avoids showing "Former member" for a moment
    // for people whose names simply have not loaded yet.
    if (audit.isPending || team.isPending) {
      return <CardListSkeleton rows={LATEST_CHANGES_LIMIT} />;
    }

    if (audit.isError || team.isError) {
      return (
        <CardBody>
          <LoadError error={audit.error ?? team.error} onRetry={retryFailedRequests} />
        </CardBody>
      );
    }

    const entries = latestAuditEntries(audit.data, LATEST_CHANGES_LIMIT);
    if (entries.length === 0) {
      return <CardBody className="text-base text-fg-muted">{texts.empty}</CardBody>;
    }

    const namesByUserId = new Map(team.data.map((user) => [user.id, user.name]));

    return (
      <ul className="divide-y divide-border">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-2.5"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap gap-x-2 text-base text-fg">
                <span className="font-medium">{t.common.auditActions[entry.action]}</span>
                <span className="min-w-0 break-words">{entry.target}</span>
              </p>
              {/* Somebody who has left the team is no longer in the team list. */}
              <p className="text-sm text-fg-muted">
                {namesByUserId.get(entry.userId) ?? t.common.unknownPerson}
              </p>
            </div>
            <RelativeTime
              value={entry.createdAt}
              now={now}
              className="shrink-0 text-sm text-fg-muted tabular-nums"
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Card>
      <CardHeader
        title={texts.heading}
        actions={
          <ButtonLink href={ROUTES.manageAudit} size="sm">
            {texts.viewAll}
          </ButtonLink>
        }
      />
      {renderEntries()}
    </Card>
  );
}
