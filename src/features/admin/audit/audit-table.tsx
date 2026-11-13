"use client";

/** The table of the audit log: one row per change, in the order it is given. */
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { formatDateTime } from "@/core/format";
import type { AuditEntry, Id } from "@/core/types";
import { useT } from "@/i18n";

/** The old or the new value of a change. Long values wrap inside the cell. */
function ValueCell({ value }: { value: string | null }) {
  const t = useT();

  if (value === null) {
    return (
      <Td className="text-fg-muted">
        {/* A screen reader would skip a lone dash or read it oddly, so it gets a word instead. */}
        <span aria-hidden="true">{t.adminAudit.noValue}</span>
        <VisuallyHidden>{t.common.states.none}</VisuallyHidden>
      </Td>
    );
  }

  return <Td className="break-words">{value}</Td>;
}

export function AuditTable({
  entries,
  namesByUserId,
}: {
  entries: readonly AuditEntry[];
  /** The names of the people on the team today, by user id. */
  namesByUserId: ReadonlyMap<Id, string>;
}) {
  const t = useT();
  const columns = t.adminAudit.columns;

  return (
    // "table-fixed" makes the browser respect the column widths below, so a
    // long value wraps inside its cell instead of stretching the table. The
    // three value columns share the space that the first three leave over.
    // The minimum width keeps them readable on a phone: the table then
    // scrolls sideways inside its own box.
    <Table caption={t.adminAudit.title} className="min-w-240 table-fixed">
      <THead>
        <Tr>
          <Th className="w-44">{columns.when}</Th>
          <Th className="w-36">{columns.who}</Th>
          <Th className="w-48">{columns.action}</Th>
          <Th>{columns.target}</Th>
          <Th>{columns.oldValue}</Th>
          <Th>{columns.newValue}</Th>
        </Tr>
      </THead>
      <TBody>
        {entries.map((entry) => (
          <Tr key={entry.id}>
            <Td className="whitespace-nowrap tabular-nums text-fg-muted">
              <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
            </Td>
            {/* Somebody who has left the team is no longer in the team list. */}
            <Td className="break-words">
              {namesByUserId.get(entry.userId) ?? t.common.unknownPerson}
            </Td>
            <Td className="break-words font-medium">{t.common.auditActions[entry.action]}</Td>
            <Td className="break-words">{entry.target}</Td>
            <ValueCell value={entry.oldValue} />
            <ValueCell value={entry.newValue} />
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
