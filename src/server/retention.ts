import "server-only";

/**
 * The cleanup the demo data source does on every load: saved options older
 * than the retention period are deleted, and so are old searches that have
 * no options left. It runs before the lists are read, so they never show
 * rows past the period.
 */
import type { Db } from "./db";

const MS_PER_DAY = 86_400_000;

export async function applyRetention(sql: Db, now: Date): Promise<void> {
  const [settings] = await sql<{ retention_days: number }[]>`
    select retention_days from public.settings
  `;
  if (settings === undefined) return;

  const cutoff = new Date(now.getTime() - settings.retention_days * MS_PER_DAY);
  await sql`delete from public.saved_options where seen_at < ${cutoff}`;
  // A search stays while it is recent or while one of its options is kept.
  await sql`
    delete from public.searches as search
    where search.created_at < ${cutoff}
      and not exists (select 1 from public.saved_options as option where option.search_id = search.id)
  `;
}
