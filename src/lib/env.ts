/**
 * Public settings that are baked into the build.
 *
 * Next.js only inlines `process.env.NEXT_PUBLIC_*` when it is written out in
 * full, so every public variable is read here, once, and nowhere else.
 */

/**
 * Where the data comes from.
 *   api  = the Supabase database, through the website's own API (src/server)
 *   mock = demo data stored in this browser (no backend needed)
 */
export const DATA_SOURCES = ["api", "mock"] as const;
export type DataSourceName = (typeof DATA_SOURCES)[number];

/** The Supabase project the browser signs in with. Both values are public by design. */
export const SUPABASE_BROWSER_CONFIG = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
};

/**
 * Absolute base URL of the backend API, e.g. "https://api.milepost.xyz", for
 * when the API runs on its own origin (the separate-API setup). No trailing
 * slash. Empty means same-origin: the browser calls /api/* on the site it was
 * served from, exactly as in the single-app setup. See docs/going-live.md.
 */
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");

/**
 * NEXT_PUBLIC_DATA_SOURCE decides when it is set. Otherwise the database is
 * used as soon as Supabase is configured (on Vercel the Supabase integration
 * sets it), and demo data before that.
 */
function readDataSource(): DataSourceName {
  const value = process.env.NEXT_PUBLIC_DATA_SOURCE;
  if (DATA_SOURCES.includes(value as DataSourceName)) return value as DataSourceName;
  return SUPABASE_BROWSER_CONFIG.url !== "" ? "api" : "mock";
}

export const DATA_SOURCE: DataSourceName = readDataSource();

/** True while the site runs on demo data stored in the browser. */
export const IS_DEMO = DATA_SOURCE === "mock";

/**
 * Where live award searches run.
 *   demo   = invented results in the browser (no worker needed; the default)
 *   worker = the United search worker on this computer (`npm run worker`),
 *            reached through the website's /api/united routes
 */
export const LIVE_SEARCH_SOURCES = ["demo", "worker"] as const;
export type LiveSearchSource = (typeof LIVE_SEARCH_SOURCES)[number];

function readLiveSearch(): LiveSearchSource {
  const value = process.env.NEXT_PUBLIC_LIVE_SEARCH;
  return LIVE_SEARCH_SOURCES.includes(value as LiveSearchSource)
    ? (value as LiveSearchSource)
    : "demo";
}

export const LIVE_SEARCH: LiveSearchSource = readLiveSearch();
