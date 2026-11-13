"use client";

/**
 * The list of the audit log, as in the design: when (in small monospaced
 * text), who, a tag with the area, and what changed, one row per entry.
 */
import { formatShortDateTime } from "@/core/format";
import type { AuditEntry, Id } from "@/core/types";
import { useT } from "@/i18n";

import { auditArea } from "./audit-filter";
import { auditEntryText } from "./audit-text";

export function AuditTable({
  entries,
  namesByUserId,
}: {
  entries: readonly AuditEntry[];
  /** The names of the people on the team today, by user id. */
  namesByUserId: ReadonlyMap<Id, string>;
}) {
  const t = useT();

  return (
    <ul aria-label={t.adminAudit.title}>
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="-mt-px flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-border px-4 py-[11px] text-[0.875rem] min-[860px]:grid min-[860px]:grid-cols-[110px_128px_84px_minmax(0,1fr)]"
        >
          <time
            dateTime={entry.createdAt}
            className="flex-[0_0_118px] font-mono text-[13px] font-medium text-fg-muted"
          >
            {formatShortDateTime(entry.createdAt)}
          </time>
          {/* Somebody who has left the team is no longer in the team list. */}
          <span className="flex-[0_0_128px] font-bold">
            {namesByUserId.get(entry.userId) ?? t.common.unknownPerson}
          </span>
          <span className="flex-[0_0_84px]">
            <span className="rounded-sm border border-border px-[7px] py-px text-xs font-bold">
              {t.adminAudit.areas[auditArea(entry.action)]}
            </span>
          </span>
          <span className="min-w-0 flex-[1_1_260px] break-words">{auditEntryText(entry, t)}</span>
        </li>
      ))}
    </ul>
  );
}
