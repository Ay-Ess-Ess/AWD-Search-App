/**
 * Turns a Postgres address from Supabase or Vercel into options for the
 * `postgres` package. Shared by the website's server (./db.ts) and the
 * scripts (scripts/db-migrate.ts, scripts/create-owner.ts), so it must not
 * import anything that only works inside Next.js.
 *
 * The addresses carry extra settings meant for other tools ("pgbouncer=true"
 * for Prisma, "supa=…" from Vercel's integration). Passed on as they are,
 * Postgres would refuse them as unknown, so only the parts that matter are
 * kept. Supabase always needs an encrypted connection.
 */
export interface ConnectionOptions {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: "require";
  prepare: boolean;
}

export function connectionOptions(url: string): ConnectionOptions {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 5432),
    database: decodeURIComponent(parsed.pathname.replace(/^\//, "")) || "postgres",
    username: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    ssl: "require",
    // The pooled address (port 6543) shares one connection between many
    // requests, which does not work with prepared statements.
    prepare: false,
  };
}
