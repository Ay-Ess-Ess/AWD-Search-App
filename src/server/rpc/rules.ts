import "server-only";

/**
 * Pricing rules. The versioning itself (a new version on every edit, undo,
 * the duplicate check) lives in `src/core/pricing/rule-versions.ts` and is
 * the same code the demo data source runs. This file loads an airline's
 * rules, lets that code work on them, and writes back the rows it changed,
 * with the permission checks and audit entries around it.
 */
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ruleTarget, ruleValues } from "@/core/audit-wording";
import { AppError } from "@/core/errors";
import {
  createRule,
  draftFromVersion,
  findConflict,
  headVersion,
  planUndo,
  removeRule,
  reviseRule,
  undoLastChange,
  undoWouldRemoveDefaultRule,
  type RuleChangeContext,
} from "@/core/pricing";
import type { Id, PriceRule, PriceRuleDraft } from "@/core/types";
import { priceRuleDraftSchema } from "@/core/validation";
import type { PriceRulesPort } from "@/data/ports";
import { recordAudit } from "../audit";
import { db, type Db } from "../db";
import { requireAirline } from "../lookups";
import { toRule, type RuleRow } from "../rows";
import { idSchema, noArgs, type Call, type RpcArea } from "./define";

function changeContext(call: Call): RuleChangeContext {
  return { now: call.now, userId: call.user.id, newId: randomUUID };
}

/**
 * Starts a rule change: only one runs at a time, so two admins cannot both
 * pass the duplicate check and then both save.
 */
async function lockRules(sql: Db): Promise<void> {
  await sql`lock table public.price_rules in share row exclusive mode`;
}

/** Every version of every rule of one airline, oldest first. */
async function airlineRules(sql: Db, airlineId: Id): Promise<PriceRule[]> {
  const rows = await sql<RuleRow[]>`
    select * from public.price_rules where airline_id = ${airlineId} order by created_at, id
  `;
  return rows.map(toRule);
}

/** The airline a rule belongs to. Unknown rules are "not_found". */
async function airlineOfRule(sql: Db, lineageId: Id): Promise<Id> {
  const [row] = await sql<{ airline_id: string }[]>`
    select airline_id from public.price_rules where lineage_id = ${lineageId} limit 1
  `;
  if (row === undefined) throw new AppError("not_found");
  return row.airline_id;
}

/** The newest version of a rule that still exists. Removed and unknown rules are "not_found". */
function requireLiveRule(rules: readonly PriceRule[], lineageId: Id): PriceRule {
  const head = headVersion(rules, lineageId);
  if (head === null || head.supersededAt !== null) throw new AppError("not_found");
  return head;
}

function assertNoConflict(
  rules: readonly PriceRule[],
  draft: PriceRuleDraft,
  now: Date,
  ignoreLineageId?: Id,
): void {
  if (findConflict(rules, draft, now, ignoreLineageId) !== null) throw new AppError("conflict");
}

/** True when two versions have the same values (and so need no writing). */
function sameVersion(a: PriceRule, b: PriceRule): boolean {
  return JSON.stringify(toColumns(a)) === JSON.stringify(toColumns(b));
}

function toColumns(rule: PriceRule) {
  return {
    lineage_id: rule.lineageId,
    airline_id: rule.airlineId,
    match: rule.match,
    rate_per_mile: rule.ratePerMile,
    add_taxes: rule.addTaxes,
    rounding: rule.rounding,
    currency: rule.currency,
    effective_from: rule.effectiveFrom,
    superseded_at: rule.supersededAt,
    created_by: rule.createdBy,
    created_at: rule.createdAt,
  };
}

/** Writes what a rule change did: new versions are added, changed ones updated, dropped ones deleted. */
async function saveChanges(
  sql: Db,
  before: readonly PriceRule[],
  after: readonly PriceRule[],
): Promise<void> {
  const beforeById = new Map(before.map((rule) => [rule.id, rule]));
  const afterIds = new Set(after.map((rule) => rule.id));

  for (const rule of after) {
    const previous = beforeById.get(rule.id);
    if (previous !== undefined && sameVersion(previous, rule)) continue;

    const columns = toColumns(rule);
    if (previous === undefined) {
      await sql`
        insert into public.price_rules (
          id, lineage_id, airline_id, match, rate_per_mile, add_taxes, rounding, currency,
          effective_from, superseded_at, created_by, created_at
        ) values (
          ${rule.id}, ${columns.lineage_id}, ${columns.airline_id}, ${sql.json(columns.match as unknown as Parameters<typeof sql.json>[0])},
          ${columns.rate_per_mile}, ${columns.add_taxes}, ${columns.rounding}, ${columns.currency},
          ${columns.effective_from}, ${columns.superseded_at}, ${columns.created_by},
          ${columns.created_at}
        )
      `;
    } else {
      await sql`
        update public.price_rules set
          match = ${sql.json(columns.match as unknown as Parameters<typeof sql.json>[0])},
          rate_per_mile = ${columns.rate_per_mile},
          add_taxes = ${columns.add_taxes},
          rounding = ${columns.rounding},
          currency = ${columns.currency},
          effective_from = ${columns.effective_from},
          superseded_at = ${columns.superseded_at}
        where id = ${rule.id}
      `;
    }
  }

  for (const rule of before) {
    if (!afterIds.has(rule.id)) await sql`delete from public.price_rules where id = ${rule.id}`;
  }
}

export const rulesApi: RpcArea<PriceRulesPort> = {
  list: {
    permission: "workspace.use",
    args: noArgs,
    run: async () => {
      const rows = await db()<RuleRow[]>`select * from public.price_rules order by created_at, id`;
      return rows.map(toRule);
    },
  },

  create: {
    permission: "pricing.manage",
    args: z.tuple([priceRuleDraftSchema]),
    run: (call, draft) =>
      db().begin(async (sql) => {
        await lockRules(sql);
        const airline = await requireAirline(sql, draft.airlineId);
        const rules = await airlineRules(sql, airline.id);
        assertNoConflict(rules, draft, call.now);

        const result = createRule(rules, draft, changeContext(call));
        await saveChanges(sql, rules, result.rules);
        await recordAudit(
          sql,
          call,
          "rule.created",
          ruleTarget(airline.name, result.created.match),
          null,
          ruleValues(result.created),
        );
        return result.created;
      }),
  },

  revise: {
    permission: "pricing.manage",
    args: z.tuple([idSchema, priceRuleDraftSchema]),
    run: (call, lineageId, draft) =>
      db().begin(async (sql) => {
        await lockRules(sql);
        const rules = await airlineRules(sql, await airlineOfRule(sql, lineageId));
        const current = requireLiveRule(rules, lineageId);
        // A rule belongs to one airline for its whole life.
        if (draft.airlineId !== current.airlineId) throw new AppError("invalid_input");
        // Turning the default rule into a cabin or label rule would remove the default.
        if (current.match.type === "default" && draft.match.type !== "default") {
          throw new AppError("forbidden");
        }
        const airline = await requireAirline(sql, current.airlineId);
        assertNoConflict(rules, draft, call.now, lineageId);

        const result = reviseRule(rules, lineageId, draft, changeContext(call));
        await saveChanges(sql, rules, result.rules);
        await recordAudit(
          sql,
          call,
          "rule.updated",
          ruleTarget(airline.name, result.created.match),
          ruleValues(result.previous),
          ruleValues(result.created),
        );
        return result.created;
      }),
  },

  remove: {
    permission: "pricing.manage",
    args: z.tuple([idSchema]),
    run: (call, lineageId) =>
      db().begin(async (sql) => {
        await lockRules(sql);
        const rules = await airlineRules(sql, await airlineOfRule(sql, lineageId));
        const current = requireLiveRule(rules, lineageId);
        // Without its default rule an airline's options would lose their cash price.
        if (current.match.type === "default") throw new AppError("forbidden");
        const airline = await requireAirline(sql, current.airlineId);

        const result = removeRule(rules, lineageId, changeContext(call));
        await saveChanges(sql, rules, result.rules);
        await recordAudit(
          sql,
          call,
          "rule.removed",
          ruleTarget(airline.name, result.removed.match),
          ruleValues(result.removed),
          null,
        );
      }),
  },

  undo: {
    permission: "pricing.manage",
    args: z.tuple([idSchema]),
    run: (call, lineageId) =>
      db().begin(async (sql) => {
        await lockRules(sql);
        const rules = await airlineRules(sql, await airlineOfRule(sql, lineageId));
        // Ask first what undo would do, so a refused undo changes nothing.
        const plan = planUndo(rules, lineageId, call.now);
        if (plan === null) throw new AppError("not_found");
        // The default rule cannot be removed, and undo must not be a way around that.
        if (undoWouldRemoveDefaultRule(plan)) throw new AppError("forbidden");
        // The values that come back must not clash with a rule made in the meantime.
        if (plan.kind === "restore") {
          assertNoConflict(rules, draftFromVersion(plan.version), call.now, lineageId);
        }

        const result = undoLastChange(rules, lineageId, changeContext(call));
        await saveChanges(sql, rules, result.rules);

        // What the log shows depends on what undo did: a removed rule has no
        // "old" values, and a new rule that undo removed has no "new" ones.
        const before = result.kind === "restored_removed" ? null : result.undone;
        const after = result.kind === "removed_new" ? null : result.created;
        const airline = await requireAirline(sql, result.undone.airlineId);
        await recordAudit(
          sql,
          call,
          "rule.undone",
          ruleTarget(airline.name, (after ?? result.undone).match),
          before === null ? null : ruleValues(before),
          after === null ? null : ruleValues(after),
        );
      }),
  },
};
