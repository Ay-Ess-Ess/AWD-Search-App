import "server-only";

/** Every method the API answers, by area. Adding a method to `DataSource` without one here fails the type check. */
import { auditApi, dashboardApi } from "./admin";
import { airlinesApi } from "./airlines";
import type { RpcTable } from "./define";
import { optionsApi } from "./options";
import { rulesApi } from "./rules";
import { searchesApi } from "./searches";
import { settingsApi } from "./settings";
import { teamApi } from "./team";

export const RPC_TABLE: RpcTable = {
  airlines: airlinesApi,
  rules: rulesApi,
  searches: searchesApi,
  options: optionsApi,
  settings: settingsApi,
  team: teamApi,
  audit: auditApi,
  dashboard: dashboardApi,
};
