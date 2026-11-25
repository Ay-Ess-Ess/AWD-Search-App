/**
 * Two small read-only parts of the data source: the audit log and the
 * numbers on the admin dashboard.
 */
import type { AuditPort, DashboardPort } from "../ports";
import { isSameLocalDay, MS_PER_DAY } from "./dates";
import type { MockStore } from "./store";

export function createAuditPort(store: MockStore): AuditPort {
  return {
    // Entries are added at the front, so the stored order is newest first.
    list: () => store.read("audit.view", (call) => call.state.audit),
  };
}

export function createDashboardPort(store: MockStore): DashboardPort {
  return {
    getStats: () =>
      store.read("admin.view", (call) => ({
        // "Today" is the calendar day on the viewer's own clock.
        searchesToday: call.state.searches.filter((search) =>
          isSameLocalDay(new Date(search.createdAt), call.now),
        ).length,
        searchesThisWeek: call.state.searches.filter(
          (search) => call.now.getTime() - Date.parse(search.createdAt) < 7 * MS_PER_DAY,
        ).length,
      })),
  };
}
