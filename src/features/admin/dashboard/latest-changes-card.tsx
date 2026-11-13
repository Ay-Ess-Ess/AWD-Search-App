"use client";

/**
 * The "Latest changes" card of the admin dashboard: the five newest entries
 * of the audit log (what changed, who and when) and a link to the full log.
 */
import Link from "next/link";
import { formatShortDateTime } from "@/core/format";
import { useAuditLog, useTeam } from "@/data/hooks";
import { auditEntryText } from "@/features/admin/audit/audit-text";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

import { CardListSkeleton } from "./card-list-skeleton";
import { LATEST_CHANGES_LIMIT, latestAuditEntries } from "./dashboard-data";

export function LatestChangesCard() {
  const t = useT();
  const audit = useAuditLog();
  // An audit entry only stores the id of the person, so the team list is
  // needed to show a name.
  const team = useTeam();
  const texts = t.adminDashboard.changes;

  function renderEntries() {
    // Waiting for both lists avoids showing "Former member" for a moment
    // for people whose names simply have not loaded yet.
    if (audit.isPending || team.isPending) {
      return <CardListSkeleton rows={LATEST_CHANGES_LIMIT} />;
    }
    if (audit.isError || team.isError) {
      return (
        <LoadError
          error={audit.error ?? team.error}
          onRetry={() => {
            if (audit.isError) audit.refetch();
            if (team.isError) team.refetch();
          }}
        />
      );
    }

    const entries = latestAuditEntries(audit.data, LATEST_CHANGES_LIMIT);
    if (entries.length === 0) {
      return <p className="border-t border-border py-2.5 text-fg-muted">{texts.empty}</p>;
    }

    const namesByUserId = new Map(team.data.map((user) => [user.id, user.name]));
    return (
      <ul>
        {entries.map((entry) => (
          <li key={entry.id} className="border-t border-border py-[9px]">
            <div className="font-semibold break-words">{auditEntryText(entry, t)}</div>
            <div className="text-sm text-fg-muted">
              {/* Somebody who has left the team is no longer in the team list. */}
              {namesByUserId.get(entry.userId) ?? t.common.unknownPerson}
              {" · "}
              <time dateTime={entry.createdAt}>{formatShortDateTime(entry.createdAt)}</time>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="min-w-0 flex-[1_1_340px] rounded-lg border border-border bg-surface p-4">
      <h2 className="section-title mb-1.5">{texts.heading}</h2>
      {renderEntries()}
      <Link
        href={ROUTES.manageAudit}
        className="mt-2 inline-flex min-h-9 items-center text-[0.875rem] font-bold text-fg underline"
      >
        {texts.viewAll} <span aria-hidden="true">&nbsp;→</span>
      </Link>
    </section>
  );
}
