import type { Id, IsoDateTime, PriceRule, PriceRuleDraft, RuleMatch } from "../types";
import { isRuleActive, isRuleScheduled, normalizeLabel } from "./select-rule";

/**
 * Rule versions are append-only. Every function here takes the current list of
 * versions and returns a NEW list; nothing is edited in place. The mock data
 * source uses these functions today, and the API can use them unchanged.
 *
 * Vocabulary:
 *  - lineage: all versions of one rule (they share `lineageId`);
 *  - head:    the newest version of a lineage;
 *  - a rule is "removed" when its head has an end date.
 */

export interface RuleChangeContext {
  now: Date;
  userId: Id;
  newId: () => Id;
}

/** A rate change larger than this share needs a second confirmation. */
export const RATE_CHANGE_CONFIRM_THRESHOLD = 0.2;

/** Rates are compared as whole millionths so that 0.016 → 0.0192 is exactly +20%. */
const rateUnits = (rate: number): number => Math.round(rate * 1_000_000);

/** Change from the old rate to the new one as a share: 0.25 means +25%. Null when the old rate is zero. */
export function rateChangeRatio(oldRate: number, newRate: number): number | null {
  const before = rateUnits(oldRate);
  if (before === 0) return null;
  return (rateUnits(newRate) - before) / before;
}

/** True when a rate change is big enough to ask "are you sure?" a second time. */
export function needsSecondConfirmation(oldRate: number, newRate: number): boolean {
  if (rateUnits(oldRate) === rateUnits(newRate)) return false;
  const ratio = rateChangeRatio(oldRate, newRate);
  if (ratio === null) return true; // from zero: prices that were hidden become visible
  return Math.abs(ratio) > RATE_CHANGE_CONFIRM_THRESHOLD;
}

/**
 * All versions of one rule, oldest first.
 *
 * Two changes can carry the same timestamp (a save and an undo in the same
 * millisecond). They then keep the order they have in the list, which is the
 * order they were added in, because versions are only ever appended. The API
 * must return rule versions in creation order for the same reason.
 */
export function lineageVersions(rules: readonly PriceRule[], lineageId: Id): PriceRule[] {
  return rules
    .filter((rule) => rule.lineageId === lineageId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

/** The newest version of a rule, or null when the rule does not exist. */
export function headVersion(rules: readonly PriceRule[], lineageId: Id): PriceRule | null {
  const versions = lineageVersions(rules, lineageId);
  return versions[versions.length - 1] ?? null;
}

/** The versions shown in the rules table: active now, or scheduled to start later. */
export function currentRules(rules: readonly PriceRule[], at: Date): PriceRule[] {
  return rules.filter((rule) => isRuleActive(rule, at) || isRuleScheduled(rule, at));
}

/** Two matches are the same target when they would compete for the same options. */
export function sameMatch(a: RuleMatch, b: RuleMatch): boolean {
  if (a.type === "default" && b.type === "default") return true;
  if (a.type === "promo" && b.type === "promo") return true;
  if (a.type === "cabin" && b.type === "cabin") return a.cabin === b.cabin;
  if (a.type === "label" && b.type === "label") {
    const left = a.labels.map(normalizeLabel).sort();
    const right = b.labels.map(normalizeLabel).sort();
    return left.length === right.length && left.every((label, index) => label === right[index]);
  }
  return false;
}

/** Trims labels and drops empty ones and repeats, keeping the first spelling. */
export function cleanMatch(match: RuleMatch): RuleMatch {
  if (match.type !== "label") return match;
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const raw of match.labels) {
    const label = raw.trim().replace(/\s+/g, " ");
    const key = normalizeLabel(label);
    if (key === "" || seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
  }
  return { type: "label", labels };
}

function versionFromDraft(
  draft: PriceRuleDraft,
  lineageId: Id,
  context: RuleChangeContext,
): PriceRule {
  const nowIso = context.now.toISOString();
  const startsLater =
    draft.effectiveFrom !== undefined && Date.parse(draft.effectiveFrom) > context.now.getTime();
  return {
    id: context.newId(),
    lineageId,
    airlineId: draft.airlineId,
    match: cleanMatch(draft.match),
    ratePerMile: draft.ratePerMile,
    addTaxes: draft.addTaxes,
    rounding: draft.rounding,
    currency: draft.currency,
    effectiveFrom: startsLater ? (draft.effectiveFrom as IsoDateTime) : nowIso,
    supersededAt: null,
    createdBy: context.userId,
    createdAt: nowIso,
  };
}

/** The editable values of a version, used to repeat them in a new version. */
export function draftFromVersion(version: PriceRule): PriceRuleDraft {
  return {
    airlineId: version.airlineId,
    match: version.match,
    ratePerMile: version.ratePerMile,
    addTaxes: version.addTaxes,
    rounding: version.rounding,
    currency: version.currency,
  };
}

/** Ends every version of a rule that would still apply at `at`. */
function closeLineage(rules: readonly PriceRule[], lineageId: Id, at: IsoDateTime): PriceRule[] {
  const moment = Date.parse(at);
  return rules.map((rule) =>
    rule.lineageId === lineageId &&
    (rule.supersededAt === null || Date.parse(rule.supersededAt) > moment)
      ? { ...rule, supersededAt: at }
      : rule,
  );
}

export type RuleConflict = "duplicate_target";

/** A rule may not target the same options as another rule of the same airline. */
export function findConflict(
  rules: readonly PriceRule[],
  draft: PriceRuleDraft,
  at: Date,
  ignoreLineageId?: Id,
): RuleConflict | null {
  const match = cleanMatch(draft.match);
  const clash = currentRules(rules, at).some(
    (rule) =>
      rule.airlineId === draft.airlineId &&
      rule.lineageId !== ignoreLineageId &&
      sameMatch(rule.match, match),
  );
  return clash ? "duplicate_target" : null;
}

/** Adds a brand-new rule. */
export function createRule(
  rules: readonly PriceRule[],
  draft: PriceRuleDraft,
  context: RuleChangeContext,
): { rules: PriceRule[]; created: PriceRule } {
  const created = versionFromDraft(draft, context.newId(), context);
  return { rules: [...rules, created], created };
}

/**
 * Saves an edit as a new version. Earlier versions end when the new one
 * starts, so a change scheduled for next week leaves no gap and no overlap.
 */
export function reviseRule(
  rules: readonly PriceRule[],
  lineageId: Id,
  draft: PriceRuleDraft,
  context: RuleChangeContext,
): { rules: PriceRule[]; created: PriceRule; previous: PriceRule } {
  const previous = headVersion(rules, lineageId);
  if (previous === null) throw new Error(`Rule ${lineageId} does not exist`);
  if (previous.supersededAt !== null) throw new Error(`Rule ${lineageId} was removed`);

  const created = versionFromDraft(draft, lineageId, context);
  return {
    rules: [...closeLineage(rules, lineageId, created.effectiveFrom), created],
    created,
    previous,
  };
}

/** Removes a rule by ending all of its versions now. Its history stays. */
export function removeRule(
  rules: readonly PriceRule[],
  lineageId: Id,
  context: RuleChangeContext,
): { rules: PriceRule[]; removed: PriceRule } {
  const head = headVersion(rules, lineageId);
  if (head === null) throw new Error(`Rule ${lineageId} does not exist`);
  if (head.supersededAt !== null) throw new Error(`Rule ${lineageId} is already removed`);

  return { rules: closeLineage(rules, lineageId, context.now.toISOString()), removed: head };
}

/**
 * Picks, from versions that one later change ended together, the version
 * that would apply at `at` if that change had never happened. When none
 * would apply yet, it returns the next one planned to start. Null for an
 * empty list.
 */
function versionToRepeat(endedTogether: readonly PriceRule[], at: Date): PriceRule | null {
  // Replay the versions in the order they were saved: each one takes over
  // from its start date and ends whatever had been planned after that.
  const periods: Array<{ version: PriceRule; from: number; to: number }> = [];
  for (const version of endedTogether) {
    const from = Date.parse(version.effectiveFrom);
    for (const period of periods) period.to = Math.min(period.to, from);
    periods.push({ version, from, to: Infinity });
  }
  // A version that was replaced before it could start covers no time at all.
  // What is left is in time order, because a later version always ends the
  // ones that would have started after it.
  const real = periods.filter((period) => period.to > period.from);

  const moment = at.getTime();
  const current = real.find((period) => period.from <= moment && moment < period.to);
  const next = real.find((period) => period.from > moment);
  return (current ?? next)?.version ?? null;
}

/** What "Undo" would do to a rule right now. */
export type UndoPlan =
  /** Undo ends the rule: its latest version added it, or brought it back after a removal. */
  | { kind: "remove"; head: PriceRule }
  /** Undo adds a new version that repeats the values of `version`. */
  | { kind: "restore"; head: PriceRule; version: PriceRule; ruleWasRemoved: boolean };

/**
 * Works out what undoing the latest change to a rule means, without changing
 * anything. Use it to check the outcome first, for example that the values
 * coming back do not clash with a newer rule. Null when the rule does not exist.
 *
 * Undo brings back the values that would apply now if the latest change had
 * never been made. A change that was planned for a later date and was
 * cancelled by the latest change is not brought back: it has to be planned
 * again. This keeps undo to one new version, and it can never make a rate
 * apply earlier than it was planned for.
 */
export function planUndo(rules: readonly PriceRule[], lineageId: Id, now: Date): UndoPlan | null {
  const versions = lineageVersions(rules, lineageId);
  const head = versions[versions.length - 1];
  if (head === undefined) return null;

  // The rule was removed: look at every version the removal ended.
  if (head.supersededAt !== null) {
    const removedAt = head.supersededAt;
    const ended = versions.filter((version) => version.supersededAt === removedAt);
    const version = versionToRepeat(ended, now) ?? head;
    return { kind: "restore", head, version, ruleWasRemoved: true };
  }

  // The versions that ended when the latest one was saved. When there are
  // none, the latest version did not replace anything: it added the rule,
  // or it brought the rule back after a removal.
  const replaced = versions.filter(
    (version) => version !== head && version.supersededAt === head.effectiveFrom,
  );
  const version = versionToRepeat(replaced, now);
  if (version === null) return { kind: "remove", head };
  return { kind: "restore", head, version, ruleWasRemoved: false };
}

/**
 * True when undo would leave an airline without its default rule: undo would
 * end the default rule, or the values coming back belong to a time when the
 * rule was still a cabin or label rule. Such an undo must be refused, because
 * options without a default rule lose their cash price.
 */
export function undoWouldRemoveDefaultRule(plan: UndoPlan): boolean {
  const isLiveDefault = plan.head.match.type === "default" && plan.head.supersededAt === null;
  if (!isLiveDefault) return false;
  return plan.kind === "remove" || plan.version.match.type !== "default";
}

export type UndoResult =
  /** The previous values are back, as a new version. */
  | { kind: "restored_previous"; rules: PriceRule[]; created: PriceRule; undone: PriceRule }
  /** The rule had been removed and is back. */
  | { kind: "restored_removed"; rules: PriceRule[]; created: PriceRule; undone: PriceRule }
  /** The latest version had added the rule (or brought it back), so undo ends the rule. */
  | { kind: "removed_new"; rules: PriceRule[]; undone: PriceRule };

/**
 * Undoes the latest change to a rule, as worked out by `planUndo`. Undo never
 * deletes history: it adds a new version that repeats the earlier values, or
 * it ends a rule whose latest version had added it.
 */
export function undoLastChange(
  rules: readonly PriceRule[],
  lineageId: Id,
  context: RuleChangeContext,
): UndoResult {
  const plan = planUndo(rules, lineageId, context.now);
  if (plan === null) throw new Error(`Rule ${lineageId} does not exist`);

  if (plan.kind === "remove") {
    const result = removeRule(rules, lineageId, context);
    return { kind: "removed_new", rules: result.rules, undone: result.removed };
  }

  // Values that were planned for a later date keep that date; anything else
  // starts now (`versionFromDraft` ignores a start date in the past).
  const created = versionFromDraft(
    { ...draftFromVersion(plan.version), effectiveFrom: plan.version.effectiveFrom },
    lineageId,
    context,
  );
  // The change being undone ends now, together with anything planned after it.
  const ended = closeLineage(rules, lineageId, context.now.toISOString());
  return {
    kind: plan.ruleWasRemoved ? "restored_removed" : "restored_previous",
    rules: [...ended, created],
    created,
    undone: plan.head,
  };
}
