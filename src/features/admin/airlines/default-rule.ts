/**
 * Finds the airlines that are switched on but have no default pricing rule.
 *
 * The default rule is the fallback that prices every option no other rule
 * matches. Without it some options of the airline show no cash price, so the
 * Airlines page warns the admin about each airline in that state.
 */
import { isRuleActive } from "@/core/pricing";
import type { Airline, Id, PriceRule } from "@/core/types";

/** True when the airline has a default rule that applies at `now`. */
export function hasActiveDefaultRule(
  rules: readonly PriceRule[],
  airlineId: Id,
  now: Date,
): boolean {
  return rules.some(
    (rule) =>
      rule.airlineId === airlineId && rule.match.type === "default" && isRuleActive(rule, now),
  );
}

/**
 * The airlines that need a warning, in the order they were given.
 * An airline that is off shows nothing to the team, so it is left out.
 */
export function airlinesMissingDefaultRule(
  airlines: readonly Airline[],
  rules: readonly PriceRule[],
  now: Date,
): Airline[] {
  return airlines.filter(
    (airline) => airline.enabled && !hasActiveDefaultRule(rules, airline.id, now),
  );
}
