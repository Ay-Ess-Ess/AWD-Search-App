import type { Cabin, Id, PriceRule } from "../types";

/** The facts about an award option that decide which pricing rule applies. */
export interface RuleSubject {
  airlineId: Id;
  cabin: Cabin;
  awardLabel: string | null;
}

/**
 * A version is active when it has started and has not been replaced yet.
 * A scheduled change keeps the old version active until the new one starts.
 */
export function isRuleActive(rule: PriceRule, at: Date): boolean {
  const moment = at.getTime();
  if (Date.parse(rule.effectiveFrom) > moment) return false;
  if (rule.supersededAt !== null && Date.parse(rule.supersededAt) <= moment) return false;
  return true;
}

/** A version that was saved but only starts to apply in the future. */
export function isRuleScheduled(rule: PriceRule, at: Date): boolean {
  return rule.supersededAt === null && Date.parse(rule.effectiveFrom) > at.getTime();
}

/** Lower-case and collapse spaces, so "  SAVER  award" equals "saver award". */
export function normalizeLabel(label: string): string {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Length of the longest label of the rule that the award label contains,
 * or 0 when none matches. Longer means more specific.
 */
function labelMatchLength(labels: readonly string[], awardLabel: string | null): number {
  if (awardLabel === null) return 0;
  const shown = normalizeLabel(awardLabel);
  let longest = 0;
  for (const label of labels) {
    const wanted = normalizeLabel(label);
    if (wanted.length > longest && shown.includes(wanted)) longest = wanted.length;
  }
  return longest;
}

/** Newest first: by start date, then by creation date, then by id to stay deterministic. */
function newestFirst(a: PriceRule, b: PriceRule): number {
  return (
    Date.parse(b.effectiveFrom) - Date.parse(a.effectiveFrom) ||
    Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

/**
 * Picks the rule that prices an option. The most specific active rule wins:
 * an award-label match, then a cabin match, then the airline default.
 * Returns null when the airline has no active rule at all.
 */
export function selectRule(
  rules: readonly PriceRule[],
  subject: RuleSubject,
  at: Date,
): PriceRule | null {
  const active = rules.filter(
    (rule) => rule.airlineId === subject.airlineId && isRuleActive(rule, at),
  );

  let bestLabelRule: PriceRule | null = null;
  let bestLabelLength = 0;
  for (const rule of [...active].sort(newestFirst)) {
    if (rule.match.type !== "label") continue;
    const length = labelMatchLength(rule.match.labels, subject.awardLabel);
    // Strictly greater: on a tie the newer rule, which comes first, is kept.
    if (length > bestLabelLength) {
      bestLabelRule = rule;
      bestLabelLength = length;
    }
  }
  if (bestLabelRule) return bestLabelRule;

  const cabinRules = active
    .filter((rule) => rule.match.type === "cabin" && rule.match.cabin === subject.cabin)
    .sort(newestFirst);
  if (cabinRules.length > 0) return cabinRules[0];

  const defaultRules = active.filter((rule) => rule.match.type === "default").sort(newestFirst);
  return defaultRules[0] ?? null;
}
