/**
 * Pricing rules. The versioning itself (new version on every edit, undo,
 * duplicate check) lives in `src/core/pricing/rule-versions.ts`; this file
 * adds what a server adds around it: permission checks, input checks, error
 * codes and audit entries.
 */
import { AppError } from "@/core/errors";
import {
  cleanMatch,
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
import { ROUNDING_STEPS, type Id, type PriceRule, type PriceRuleDraft } from "@/core/types";
import type { PriceRulesPort } from "../ports";
import { recordAudit } from "./audit-log";
import { ruleTarget, ruleValues } from "@/core/audit-wording";
import { requireAirline } from "./lookups";
import type { MockState } from "./state";
import type { Call, MockStore } from "./store";

function changeContext(call: Call): RuleChangeContext {
  return { now: call.now, userId: call.user.id, newId: call.newId };
}

/** Rejects a draft the rule editor should never send. */
function assertValidDraft(draft: PriceRuleDraft): void {
  const rateIsValid = Number.isFinite(draft.ratePerMile) && draft.ratePerMile >= 0;
  const roundingIsValid = ROUNDING_STEPS.includes(draft.rounding);
  const currencyIsValid = draft.currency.trim() !== "";
  // A label rule without any label would never match an option.
  const match = cleanMatch(draft.match);
  const matchIsValid = match.type !== "label" || match.labels.length > 0;

  if (!rateIsValid || !roundingIsValid || !currencyIsValid || !matchIsValid) {
    throw new AppError("invalid_input");
  }
}

/** The newest version of a rule that still exists. Removed and unknown rules are "not_found". */
function requireLiveRule(state: MockState, lineageId: Id): PriceRule {
  const head = headVersion(state.rules, lineageId);
  if (head === null || head.supersededAt !== null) throw new AppError("not_found");
  return head;
}

function assertNoConflict(call: Call, draft: PriceRuleDraft, ignoreLineageId?: Id): void {
  if (findConflict(call.state.rules, draft, call.now, ignoreLineageId) !== null) {
    throw new AppError("conflict");
  }
}

export function createRulesPort(store: MockStore): PriceRulesPort {
  return {
    list: () => store.read("workspace.use", (call) => call.state.rules),

    create: (draft) =>
      store.change("pricing.manage", (call) => {
        const airline = requireAirline(call.state, draft.airlineId);
        assertValidDraft(draft);
        assertNoConflict(call, draft);

        const result = createRule(call.state.rules, draft, changeContext(call));
        call.state.rules = result.rules;
        recordAudit(
          call,
          "rule.created",
          ruleTarget(airline.name, result.created.match),
          null,
          ruleValues(result.created),
        );
        return result.created;
      }),

    revise: (lineageId, draft) =>
      store.change("pricing.manage", (call) => {
        const current = requireLiveRule(call.state, lineageId);
        const airline = requireAirline(call.state, draft.airlineId);
        assertValidDraft(draft);
        // A rule belongs to one airline for its whole life.
        if (draft.airlineId !== current.airlineId) throw new AppError("invalid_input");
        // Turning the default rule into a cabin or label rule would remove the default.
        if (current.match.type === "default" && draft.match.type !== "default") {
          throw new AppError("forbidden");
        }
        assertNoConflict(call, draft, lineageId);

        const result = reviseRule(call.state.rules, lineageId, draft, changeContext(call));
        call.state.rules = result.rules;
        recordAudit(
          call,
          "rule.updated",
          ruleTarget(airline.name, result.created.match),
          ruleValues(result.previous),
          ruleValues(result.created),
        );
        return result.created;
      }),

    remove: (lineageId) =>
      store.change("pricing.manage", (call) => {
        const current = requireLiveRule(call.state, lineageId);
        // Without its default rule an airline's options would lose their cash price.
        if (current.match.type === "default") throw new AppError("forbidden");
        const airline = requireAirline(call.state, current.airlineId);

        const result = removeRule(call.state.rules, lineageId, changeContext(call));
        call.state.rules = result.rules;
        recordAudit(
          call,
          "rule.removed",
          ruleTarget(airline.name, result.removed.match),
          ruleValues(result.removed),
          null,
        );
      }),

    undo: (lineageId) =>
      store.change("pricing.manage", (call) => {
        // Ask first what undo would do, so a refused undo changes nothing.
        const plan = planUndo(call.state.rules, lineageId, call.now);
        if (plan === null) throw new AppError("not_found");
        // The default rule cannot be removed, and undo must not be a way around that.
        if (undoWouldRemoveDefaultRule(plan)) throw new AppError("forbidden");
        // The values that come back must not clash with a rule made in the meantime.
        if (plan.kind === "restore") {
          assertNoConflict(call, draftFromVersion(plan.version), lineageId);
        }

        const result = undoLastChange(call.state.rules, lineageId, changeContext(call));
        call.state.rules = result.rules;

        // What the log shows depends on what undo did: a removed rule has no
        // "old" values, and a new rule that undo removed has no "new" ones.
        const before = result.kind === "restored_removed" ? null : result.undone;
        const after = result.kind === "removed_new" ? null : result.created;
        const airline = requireAirline(call.state, result.undone.airlineId);
        recordAudit(
          call,
          "rule.undone",
          ruleTarget(airline.name, (after ?? result.undone).match),
          before === null ? null : ruleValues(before),
          after === null ? null : ruleValues(after),
        );
      }),
  };
}
