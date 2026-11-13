import "server-only";

/**
 * Adds entries to the audit log. Every change an admin makes calls this
 * inside the same transaction as the change, so the log never claims a
 * change that did not happen (or misses one that did).
 */
import type { AuditAction } from "@/core/types";
import type { Db } from "./db";
import type { Call } from "./rpc/define";

export async function recordAudit(
  sql: Db,
  call: Call,
  action: AuditAction,
  target: string,
  oldValue: string | null,
  newValue: string | null,
): Promise<void> {
  await sql`
    insert into public.audit_log (user_id, action, target, old_value, new_value, created_at)
    values (${call.user.id}, ${action}, ${target}, ${oldValue}, ${newValue}, ${call.now})
  `;
}
