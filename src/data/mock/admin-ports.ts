/**
 * Three small read-only parts of the data source: the audit log, the status
 * of the browser extension and the numbers on the admin dashboard.
 */
import type { ExtensionStatus } from "@/core/types";
import { isVersionBelow } from "@/core/version";
import type { AuditPort, DashboardPort, ExtensionPort } from "../ports";
import { isSameLocalDay, MS_PER_DAY } from "./dates";
import type { MockState } from "./state";
import type { MockStore } from "./store";

export function createAuditPort(store: MockStore): AuditPort {
  return {
    // Entries are added at the front, so the stored order is newest first.
    list: () => store.read("audit.view", (call) => call.state.audit),
  };
}

/**
 * The stored status says what the demo pretends is installed. An extension
 * that is ready but older than the minimum version set by an admin is
 * reported as outdated.
 */
function reportedExtensionStatus(state: MockState): ExtensionStatus {
  const stored = state.extension;
  const isTooOld =
    stored.state === "ready" &&
    stored.version !== null &&
    isVersionBelow(stored.version, state.settings.minExtensionVersion);
  return isTooOld ? { state: "outdated", version: stored.version } : stored;
}

export function createExtensionPort(store: MockStore): ExtensionPort {
  return {
    getStatus: () => store.read("workspace.use", (call) => reportedExtensionStatus(call.state)),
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
