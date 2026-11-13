/**
 * Small pieces of text about pricing rules that several parts of the Points
 * pricing screen share: the rounding step, a rule's name, a one-line summary.
 */
import { formatRate } from "@/core/pricing";
import type { Airline, Id, PriceRule, RoundingStep, RuleMatch } from "@/core/types";
import type { ValidationMessageKey } from "@/core/validation";
import { describeMatch } from "@/features/shared/rule-text";
import { fill, type Messages } from "@/i18n";

type RoundingTextKey = keyof Messages["pricing"]["rounding"];

/**
 * The message key of each rounding step, written out so that TypeScript
 * checks it: a new step cannot be added without giving it a text.
 */
const ROUNDING_TEXT_KEYS: Record<RoundingStep, RoundingTextKey> = {
  0.01: "0.01",
  1: "1",
  5: "5",
  10: "10",
};

/** "Nearest 0.01", "Nearest 5" ... */
export function roundingText(t: Messages, step: RoundingStep): string {
  return t.pricing.rounding[ROUNDING_TEXT_KEYS[step]];
}

/** The airline's name, or "Unknown airline" when it is not in the list. */
export function airlineNameOf(t: Messages, airlines: readonly Airline[], airlineId: Id): string {
  const airline = airlines.find((candidate) => candidate.id === airlineId);
  return airline === undefined ? t.adminPricing.unknownAirline : airline.name;
}

/** "United · Label contains Saver". */
export function ruleName(t: Messages, airlineName: string, match: RuleMatch): string {
  return fill(t.adminPricing.ruleName, {
    airline: airlineName,
    target: describeMatch(t, match),
  });
}

/** One version of a rule in a few words: "0.018 per mile · taxes added · Nearest 0.01 · USD". */
export function ruleSummary(t: Messages, rule: PriceRule): string {
  return fill(t.adminPricing.history.summary, {
    rate: formatRate(rule.ratePerMile),
    taxes: rule.addTaxes
      ? t.adminPricing.history.summaryTaxesAdded
      : t.adminPricing.history.summaryTaxesNotAdded,
    rounding: roundingText(t, rule.rounding),
    currency: rule.currency,
  });
}

/** The sentence for a failed form check, or nothing when the field is fine. */
export function validationText(
  t: Messages,
  key: ValidationMessageKey | undefined,
): string | undefined {
  return key === undefined ? undefined : t.common.validation[key];
}
