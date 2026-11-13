import "server-only";

/**
 * The database connection of the website's server. Queries are written as
 * plain SQL with the `postgres` package: sql`select … where id = ${id}`
 * sends `id` as a parameter, never as text inside the query.
 */
import postgres, { type Sql } from "postgres";
import { connectionOptions } from "./db-connection";
import { serverEnv } from "./env";

/** Few connections per server instance: Supabase's pooler shares them further. */
const MAX_CONNECTIONS = 5;
const IDLE_TIMEOUT_SECONDS = 20;
const CONNECT_TIMEOUT_SECONDS = 15;

// The development server reloads files after every edit. Keeping the pool on
// `globalThis` stops each reload from opening new connections.
const holder = globalThis as typeof globalThis & { milepostSql?: Sql };

export function db(): Sql {
  holder.milepostSql ??= postgres({
    ...connectionOptions(serverEnv.postgresUrl()),
    max: MAX_CONNECTIONS,
    idle_timeout: IDLE_TIMEOUT_SECONDS,
    connect_timeout: CONNECT_TIMEOUT_SECONDS,
  });
  return holder.milepostSql;
}

/** A query runner: the pool itself or an open transaction. */
export type Db = Sql | postgres.TransactionSql;
