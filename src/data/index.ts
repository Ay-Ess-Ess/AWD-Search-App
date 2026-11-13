import { DATA_SOURCE, LIVE_SEARCH } from "@/lib/env";
import { createApiDataSource } from "./api";
import { createMockDataSource } from "./mock";
import type { DataSource } from "./ports";

/**
 * The one place that decides where data comes from.
 *
 * Two choices (see DATA_SOURCE in src/lib/env.ts): the Supabase database
 * behind the website's API, or demo data that lives in the browser. Both
 * implement the same `DataSource` contract, so no screen changes.
 */
function createDataSource(): DataSource {
  switch (DATA_SOURCE) {
    case "api":
      return createApiDataSource();
    case "mock":
      return createMockDataSource({ liveSearch: LIVE_SEARCH });
  }
}

let instance: DataSource | undefined;

export function getDataSource(): DataSource {
  if (typeof window === "undefined") {
    // Screens load data after the page is in the browser (inside effects and
    // query functions). Reaching this line means a component asked for data
    // while being rendered on the server.
    throw new Error("The data source can only be used in the browser.");
  }

  instance ??= createDataSource();
  return instance;
}

export type { DataSource } from "./ports";
