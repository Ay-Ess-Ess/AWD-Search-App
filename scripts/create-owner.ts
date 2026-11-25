/**
 * Creates the team's first owner, who then adds everybody else in
 * /manage → Team. Run it once, after `npm run db:migrate`:
 *
 *   npm run owner:create -- --email you@company.com --name "Your Name"
 *
 * It prints a starting password: sign in with it, then choose your own in the
 * account menu (top right). Run it again with the email of somebody already
 * on the team and it gives them a new starting password instead (for an
 * owner who is locked out).
 *
 * The first time, it also gives United its default pricing rule (0.016 per
 * mile, taxes added) and switches United on, so searching works at once.
 * Change the rate in /manage → Points pricing.
 *
 * Reads POSTGRES_URL_NON_POOLING, SUPABASE_URL and SUPABASE_SECRET_KEY
 * (from .env.local when it exists).
 */
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { onOff, ruleTarget, ruleValues } from "../src/core/audit-wording";
import { createRule } from "../src/core/pricing";
import type { PriceRuleDraft } from "../src/core/types";
import { inviteSchema } from "../src/core/validation";
import { connectionOptions } from "../src/server/db-connection";
import { newStartingPassword } from "../src/server/passwords";

/** The cash value of a United mile the team starts with; change it in Points pricing. */
const STARTING_UNITED_RATE = 0.016;

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (see .env.example).`);
  return value;
}

async function main(): Promise<void> {
  if (process.argv.includes("--help")) {
    console.log('npm run owner:create -- --email you@company.com --name "Your Name"');
    return;
  }
  if (process.env.POSTGRES_URL_NON_POOLING === undefined) process.loadEnvFile(".env.local");

  const { values } = parseArgs({
    options: { email: { type: "string" }, name: { type: "string" } },
  });
  const auth = createClient(
    process.env.SUPABASE_URL ?? setting("NEXT_PUBLIC_SUPABASE_URL"),
    setting("SUPABASE_SECRET_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth.admin;
  const sql = postgres(connectionOptions(setting("POSTGRES_URL_NON_POOLING")));

  try {
    const email = (values.email ?? "").trim().toLowerCase();
    const [existing] = await sql<{ id: string; name: string }[]>`
      select id, name from public.profiles where lower(email) = ${email}
    `;
    const startingPassword = newStartingPassword();

    if (existing !== undefined) {
      const updated = await auth.updateUserById(existing.id, { password: startingPassword });
      if (updated.error !== null) throw new Error(updated.error.message);
      console.log(`\n${existing.name} (${email}) has a new starting password:\n`);
      console.log(`    ${startingPassword}\n`);
      return;
    }

    const input = inviteSchema.safeParse({ email, name: values.name ?? "", role: "member" });
    if (!input.success) {
      throw new Error(
        'Give a valid --email and a --name, e.g. --email you@company.com --name "Your Name".',
      );
    }
    const [owners] = await sql<{ count: number }[]>`
      select count(*)::int as count from public.profiles where role = 'owner'
    `;
    if ((owners?.count ?? 0) > 0) {
      throw new Error("The team already has an owner. Add people in /manage → Team instead.");
    }

    const created = await auth.createUser({
      email,
      password: startingPassword,
      email_confirm: true,
      user_metadata: { name: input.data.name },
    });
    if (created.error !== null) throw new Error(created.error.message);
    const ownerId = created.data.user.id;
    const now = new Date();

    try {
      await sql.begin(async (transaction) => {
        await transaction`
          insert into public.profiles (id, email, name, role, status, created_at)
          values (${ownerId}, ${email}, ${input.data.name}, 'owner', 'invited', ${now})
        `;
        await startUnited(transaction, ownerId, now);
      });
    } catch (error) {
      // Without its profile the account would be a stranger: remove it again.
      await auth.deleteUser(ownerId);
      throw error;
    }

    console.log(`\nOwner created: ${input.data.name} (${email}). Starting password:\n`);
    console.log(`    ${startingPassword}\n`);
    console.log("Sign in with it, then choose your own password in the account menu (top right).");
  } finally {
    await sql.end();
  }
}

/** United's default rule and its switch, unless the team has set up United already. */
async function startUnited(
  sql: postgres.TransactionSql,
  ownerId: string,
  now: Date,
): Promise<void> {
  const [united] = await sql<{ id: string; name: string; enabled: boolean }[]>`
    select id, name, enabled from public.airlines where code = 'united'
  `;
  if (united === undefined) return;
  const [rules] = await sql<{ count: number }[]>`
    select count(*)::int as count from public.price_rules where airline_id = ${united.id}
  `;
  if ((rules?.count ?? 0) > 0) return;

  const draft: PriceRuleDraft = {
    airlineId: united.id,
    match: { type: "default" },
    ratePerMile: STARTING_UNITED_RATE,
    addTaxes: true,
    rounding: 0.01,
    currency: "USD",
  };
  const { created: rule } = createRule([], draft, { now, userId: ownerId, newId: randomUUID });
  await sql`
    insert into public.price_rules (
      id, lineage_id, airline_id, match, rate_per_mile, add_taxes, rounding, currency,
      effective_from, superseded_at, created_by, created_at
    ) values (
      ${rule.id}, ${rule.lineageId}, ${rule.airlineId}, ${sql.json(rule.match as unknown as Parameters<typeof sql.json>[0])},
      ${rule.ratePerMile}, ${rule.addTaxes}, ${rule.rounding}, ${rule.currency},
      ${rule.effectiveFrom}, ${rule.supersededAt}, ${rule.createdBy}, ${rule.createdAt}
    )
  `;
  await sql`
    insert into public.audit_log (user_id, action, target, old_value, new_value, created_at)
    values (${ownerId}, 'rule.created', ${ruleTarget(united.name, rule.match)}, null,
            ${ruleValues(rule)}, ${now})
  `;

  if (!united.enabled) {
    await sql`update public.airlines set enabled = true where id = ${united.id}`;
    await sql`
      insert into public.audit_log (user_id, action, target, old_value, new_value, created_at)
      values (${ownerId}, 'airline.enabled', ${united.name}, ${onOff(false)}, ${onOff(true)}, ${now})
    `;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
