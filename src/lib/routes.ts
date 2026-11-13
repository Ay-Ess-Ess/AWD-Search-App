import type { Route } from "next";

/**
 * Every address inside the site, in one place. Components link with
 * `ROUTES.manageTeam` instead of writing "/manage/team", so a renamed page
 * is a one-line change and a typo fails the type check.
 *
 * The admin panel lives under /manage, apart from the search page. It is not
 * linked from the search page's navigation; admins open the address directly.
 */
export const ROUTES = {
  search: "/",
  manage: "/manage",
  manageAirlines: "/manage/airlines",
  managePricing: "/manage/pricing",
  manageSearches: "/manage/searches",
  manageTeam: "/manage/team",
  manageExtension: "/manage/extension",
  manageAudit: "/manage/audit",
  manageAccounts: "/manage/accounts",
} as const satisfies Record<string, Route>;

/** Where the product name in the top bar leads. */
export const HOME_ROUTE = ROUTES.search;
