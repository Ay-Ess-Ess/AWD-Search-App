/**
 * Creates and updates the database tables: runs every file in
 * supabase/migrations that has not run yet, in name order, each in its own
 * transaction, and remembers it in the table `schema_migrations`.
 *
 *   npm run db:migrate
 *
 * It connects with POSTGRES_URL_NON_POOLING (the direct connection; Vercel's
 * Supabase integration sets it). Locally it reads .env.local.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { connectionOptions } from "../src/server/db-connection";

/** npm runs scripts from the project folder. */
const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

async function main(): Promise<void> {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");

  const url = process.env.POSTGRES_URL_NON_POOLING;
  if (!url) throw new Error("POSTGRES_URL_NON_POOLING is not set (see .env.example).");

  const sql = postgres(connectionOptions(url));
  try {
    await sql`
      create table if not exists public.schema_migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      )
    `;
    // Like every other table: nothing for the browser roles.
    await sql`alter table public.schema_migrations enable row level security`;
    await sql`revoke all on public.schema_migrations from anon, authenticated`;

    const rows = await sql<{ name: string }[]>`select name from public.schema_migrations`;
    const applied = new Set(rows.map((row) => row.name));
    const files = readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith(".sql"))
      .sort();

    let ran = 0;
    for (const name of files) {
      if (applied.has(name)) continue;
      const text = readFileSync(join(MIGRATIONS_DIR, name), "utf8");
      await sql.begin(async (transaction) => {
        await transaction.unsafe(text);
        await transaction`insert into public.schema_migrations (name) values (${name})`;
      });
      console.log(`applied ${name}`);
      ran += 1;
    }
    console.log(ran === 0 ? "The database is up to date." : `Done: ${ran} migration(s) applied.`);
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
