/**
 * The demo data source: a complete implementation of `DataSource` that runs
 * in the browser and saves to localStorage. It enforces permissions, writes
 * the audit log and versions pricing rules the way the real backend will, so
 * the screens built against it keep working when the backend arrives.
 *
 * Importing this file is safe on the server. Only the default storage needs
 * a browser, and only once the data source is actually used.
 */
import type { Id } from "@/core/types";
import type { LiveSearchSource } from "@/lib/env";
import type { DataSource } from "../ports";
import { createWorkerLiveSearchPort } from "../worker/live-search-port";
import { createAuditPort, createDashboardPort, createExtensionPort } from "./admin-ports";
import { createAirlinesPort } from "./airlines-port";
import { createAuthPort } from "./auth-port";
import { createDemoPort } from "./demo-port";
import { createLiveSearchPort } from "./live-search-port";
import { createOptionsPort } from "./options-port";
import { createRulesPort } from "./rules-port";
import { createSearchesPort } from "./searches-port";
import { createSettingsPort } from "./settings-port";
import { createBrowserStorage, type MockStorage } from "./storage";
import { createMockStore } from "./store";
import { createTeamPort } from "./team-port";

export { DEMO_ACCOUNTS, DEMO_PASSWORD } from "./accounts";
export { createMemoryStorage, type MockStorage } from "./storage";

/** Long enough to see loading states, short enough not to annoy. */
const DEFAULT_LATENCY_MS = 120;
/** A pretend live search takes this many times the latency. */
const SEARCH_LATENCY_FACTOR = 10;

export interface MockDataSourceOptions {
  /** Where the state is saved. Default: the browser's localStorage. */
  storage?: MockStorage;
  /** The clock. Tests pass a fixed one. */
  now?: () => Date;
  /** How long every call waits before it answers, in milliseconds. */
  latencyMs?: number;
  /** Makes ids for new rows. Tests pass a counter. */
  newId?: () => Id;
  /**
   * Where live searches run: "demo" invents results, "worker" calls the
   * United search worker through the website's API routes. Default: "demo".
   */
  liveSearch?: LiveSearchSource;
}

export function createMockDataSource(options: MockDataSourceOptions = {}): DataSource {
  const latencyMs = options.latencyMs ?? DEFAULT_LATENCY_MS;
  const store = createMockStore({
    storage: options.storage ?? createBrowserStorage(),
    now: options.now ?? (() => new Date()),
    latencyMs,
    newId: options.newId ?? (() => crypto.randomUUID()),
  });
  const liveSearch =
    options.liveSearch === "worker"
      ? // The worker cannot see the demo session, so the demo checks who may ask.
        createWorkerLiveSearchPort((permission) => store.read(permission, () => undefined))
      : createLiveSearchPort(store, { searchDelayMs: latencyMs * SEARCH_LATENCY_FACTOR });

  return {
    auth: createAuthPort(store),
    airlines: createAirlinesPort(store),
    rules: createRulesPort(store),
    searches: createSearchesPort(store),
    options: createOptionsPort(store),
    settings: createSettingsPort(store),
    team: createTeamPort(store),
    audit: createAuditPort(store),
    extension: createExtensionPort(store),
    dashboard: createDashboardPort(store),
    liveSearch,
    demo: createDemoPort(store),
  };
}
