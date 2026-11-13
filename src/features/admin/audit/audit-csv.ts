/**
 * The audit log as CSV, for "Export CSV": one line per entry, with a header
 * line. Plain functions without React, so they can be tested on their own.
 */
import type { AuditEntry, Id } from "@/core/types";
import type { Messages } from "@/i18n";
import { auditArea } from "./audit-filter";

/** One CSV cell: quoted when it holds a comma, a quote or a line break. */
function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** The entries as CSV text, lines separated by CRLF as spreadsheets expect. */
export function auditCsv(
  entries: readonly AuditEntry[],
  namesByUserId: ReadonlyMap<Id, string>,
  t: Messages,
): string {
  const columns = t.adminAudit.csv;
  const header = [
    columns.when,
    columns.who,
    columns.area,
    columns.action,
    columns.target,
    columns.oldValue,
    columns.newValue,
  ];
  const rows = entries.map((entry) => [
    entry.createdAt,
    namesByUserId.get(entry.userId) ?? t.common.unknownPerson,
    t.adminAudit.areas[auditArea(entry.action)],
    t.common.auditActions[entry.action],
    entry.target,
    entry.oldValue ?? "",
    entry.newValue ?? "",
  ]);
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
