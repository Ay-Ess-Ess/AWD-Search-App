/**
 * Adds entries to the audit log. Every change an admin makes calls this, so
 * the log shows who changed what, and from which value to which.
 */
import type { AuditAction } from "@/core/types";
import type { Call } from "./store";

export function recordAudit(
  call: Call,
  action: AuditAction,
  target: string,
  oldValue: string | null,
  newValue: string | null,
): void {
  // The log is kept newest first, so a new entry goes to the front.
  call.state.audit.unshift({
    id: call.newId(),
    userId: call.user.id,
    action,
    target,
    oldValue,
    newValue,
    createdAt: call.now.toISOString(),
  });
}
