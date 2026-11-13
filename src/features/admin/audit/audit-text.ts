/**
 * One audit entry as a single short line, the way the design writes it:
 * "Changed pricing rule · United · label Saver: 0.017 per mile → 0.018 per mile".
 * The full values stay in the CSV export.
 */
import type { AuditEntry } from "@/core/types";
import type { Messages } from "@/i18n";

/** The first part of a stored value: "0.017 per mile · taxes added · …" becomes "0.017 per mile". */
function shortValue(value: string): string {
  return value.split(" · ")[0] ?? value;
}

export function auditEntryText(entry: AuditEntry, t: Messages): string {
  const what = `${t.common.auditActions[entry.action]} · ${entry.target}`;
  const before = entry.oldValue === null ? null : shortValue(entry.oldValue);
  const after = entry.newValue === null ? null : shortValue(entry.newValue);

  if (before === null && after === null) return what;
  // Something new (an invitation, a new rule): only what it is now.
  if (before === null) return `${what}: ${after}`;
  // Something gone (a removed rule): only what it was.
  if (after === null) return `${what}: ${before}`;
  if (before === after) return what;
  return `${what}: ${before} → ${after}`;
}
