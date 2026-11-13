/**
 * The real data source: the Supabase database behind the website's own API
 * (src/server). It implements the same `DataSource` contract as the demo
 * data source, so no screen knows which one it talks to.
 */
import type { DataSource } from "../ports";
import { createWorkerLiveSearchPort } from "../worker/live-search-port";
import { createApiAuthPort } from "./auth-port";
import { apiMethod } from "./rpc-client";

export function createApiDataSource(): DataSource {
  return {
    auth: createApiAuthPort(),
    airlines: {
      list: apiMethod("airlines", "list"),
      setEnabled: apiMethod("airlines", "setEnabled"),
    },
    rules: {
      list: apiMethod("rules", "list"),
      create: apiMethod("rules", "create"),
      revise: apiMethod("rules", "revise"),
      remove: apiMethod("rules", "remove"),
      undo: apiMethod("rules", "undo"),
    },
    searches: {
      list: apiMethod("searches", "list"),
      create: apiMethod("searches", "create"),
    },
    options: {
      list: apiMethod("options", "list"),
      clearAll: apiMethod("options", "clearAll"),
    },
    settings: {
      get: apiMethod("settings", "get"),
      update: apiMethod("settings", "update"),
    },
    team: {
      list: apiMethod("team", "list"),
      invite: apiMethod("team", "invite"),
      setRole: apiMethod("team", "setRole"),
      remove: apiMethod("team", "remove"),
      resetPassword: apiMethod("team", "resetPassword"),
    },
    audit: { list: apiMethod("audit", "list") },
    dashboard: { getStats: apiMethod("dashboard", "getStats") },
    // The browser extension does not exist yet. Once it does, the browser
    // asks it directly; the server cannot see what is installed.
    extension: { getStatus: async () => ({ state: "not_installed", version: null }) },
    // The /api/united routes check the session and the permission themselves.
    liveSearch: createWorkerLiveSearchPort(async () => {}),
  };
}
