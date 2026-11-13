import "server-only";

/** Two small read-only parts of the admin panel: the audit log and the dashboard numbers. */
import type { AuditPort, DashboardPort } from "@/data/ports";
import { db } from "../db";
import { toAuditEntry, type AuditRow } from "../rows";
import { noArgs, type RpcArea } from "./define";

/** The log is shown newest first; older entries stay in the database. */
const AUDIT_LIMIT = 2000;

export const auditApi: RpcArea<AuditPort> = {
  list: {
    permission: "audit.view",
    args: noArgs,
    run: async () => {
      const rows = await db()<AuditRow[]>`
        select * from public.audit_log order by created_at desc limit ${AUDIT_LIMIT}
      `;
      return rows.map(toAuditEntry);
    },
  },
};

export const dashboardApi: RpcArea<DashboardPort> = {
  getStats: {
    permission: "admin.view",
    args: noArgs,
    run: async (call) => {
      // "Today" is the calendar day on the viewer's own clock, as on demo data.
      const [counts] = await db()<{ today: number; week: number }[]>`
        select
          count(*) filter (
            where (created_at at time zone ${call.timeZone})::date
                = (${call.now}::timestamptz at time zone ${call.timeZone})::date
          )::int as today,
          count(*) filter (where created_at > ${call.now}::timestamptz - interval '7 days')::int as week
        from public.searches
      `;
      return { searchesToday: counts?.today ?? 0, searchesThisWeek: counts?.week ?? 0 };
    },
  },
};
