import { DATA_SOURCE } from "@/lib/env";
import { createMockDataSource } from "./mock";
import type { DataSource } from "./ports";

/**
 * The one place that decides where data comes from.
 *
 * Today there is a single choice: the demo data source that lives in the
 * browser. When the backend exists, add an HTTP implementation of
 * `DataSource` (calling the API routes), list it in `DATA_SOURCES` in
 * `src/lib/env.ts`, and add its case below. Nothing else has to change.
 */
function createDataSource(): DataSource {
  switch (DATA_SOURCE) {
    case "mock":
      return createMockDataSource();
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
