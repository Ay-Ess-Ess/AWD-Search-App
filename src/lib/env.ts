/**
 * Public settings that are baked into the build.
 *
 * Next.js only inlines `process.env.NEXT_PUBLIC_*` when it is written out in
 * full, so every public variable is read here, once, and nowhere else.
 */

/** Where the data comes from. "api" will be added together with the backend. */
export const DATA_SOURCES = ["mock"] as const;
export type DataSourceName = (typeof DATA_SOURCES)[number];

function readDataSource(): DataSourceName {
  const value = process.env.NEXT_PUBLIC_DATA_SOURCE;
  return DATA_SOURCES.includes(value as DataSourceName) ? (value as DataSourceName) : "mock";
}

export const DATA_SOURCE: DataSourceName = readDataSource();

/** True while the site runs on demo data stored in the browser. */
export const IS_DEMO = DATA_SOURCE === "mock";
