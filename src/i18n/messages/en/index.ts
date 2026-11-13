import { account } from "./account";
import { adminAccounts } from "./admin-accounts";
import { adminAirlines } from "./admin-airlines";
import { adminAudit } from "./admin-audit";
import { adminDashboard } from "./admin-dashboard";
import { adminExtension } from "./admin-extension";
import { adminPricing } from "./admin-pricing";
import { adminSearches } from "./admin-searches";
import { adminTeam } from "./admin-team";
import { airlines } from "./airlines";
import { common } from "./common";
import { extension } from "./extension";
import { pricing } from "./pricing";
import { search } from "./search";
import { ui } from "./ui";

/**
 * All English text, one file per area of the product.
 * Components read it with `useT()`, for example `t.search.form.from`.
 */
export const en = {
  common,
  ui,
  account,
  pricing,
  extension,
  airlines,
  search,
  adminDashboard,
  adminAirlines,
  adminPricing,
  adminSearches,
  adminTeam,
  adminExtension,
  adminAudit,
  adminAccounts,
};
