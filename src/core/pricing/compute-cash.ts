import type { CurrencyCode, PriceRule, RoundingStep } from "../types";
import { selectRule, type RuleSubject } from "./select-rule";

/**
 * Money is calculated in whole "micro" units (one millionth of the currency)
 * so that floating point never leaks into a price: 80,000 x 0.018 is exactly
 * 1,440, not 1,439.9999999999998.
 */
const MICRO = 1_000_000;

/** Rates are kept to six decimals; anything finer is rounded away. */
export const RATE_DECIMALS = 6;

const toMicro = (amount: number): number => Math.round(amount * MICRO);
const fromMicro = (micro: number): number => micro / MICRO;

/** Rounds half up to the nearest multiple of `step`. Works on whole micro units only. */
function roundToStep(micro: number, step: RoundingStep): number {
  const stepMicro = toMicro(step);
  const shifted = micro + stepMicro / 2;
  return shifted - (shifted % stepMicro);
}

/** The numbers needed to price one option. Miles and taxes are per passenger. */
export interface PriceInput {
  miles: number;
  taxes: number;
  taxesCurrency: CurrencyCode;
  passengers: number;
}

/** Why taxes are missing from a price, when they are. */
export type TaxesLeftOut = "rule_excludes_taxes" | "currency_mismatch";

export type CashPrice =
  | {
      status: "priced";
      /** Cash value for all passengers together. */
      total: number;
      /** Cash value for one passenger. */
      perPassenger: number;
      currency: CurrencyCode;
      rule: PriceRule;
      /** Null when taxes are part of the price. */
      taxesLeftOut: TaxesLeftOut | null;
      /** One line that shows the sum, e.g. "80,000 × 0.018 + 5.60 = 1,445.60". */
      explanation: string;
    }
  /** The matching rule has a rate of zero: show no cash price. */
  | { status: "hidden"; rule: PriceRule }
  /** The airline has no active rule. */
  | { status: "no_rule" };

const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const twoDecimals = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const rateNumber = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: RATE_DECIMALS,
});

/** "0.018" rather than "0.018000". */
export function formatRate(ratePerMile: number): string {
  return rateNumber.format(ratePerMile);
}

/** What is wrong with the numbers, or null when they can be priced. */
function inputProblem(input: PriceInput): string | null {
  if (!Number.isInteger(input.miles) || input.miles < 0) {
    return `miles must be a whole number of zero or more, got ${input.miles}`;
  }
  if (!Number.isFinite(input.taxes) || input.taxes < 0) {
    return `taxes must be zero or more, got ${input.taxes}`;
  }
  if (!Number.isInteger(input.passengers) || input.passengers < 1) {
    return `passengers must be a whole number of one or more, got ${input.passengers}`;
  }
  return null;
}

/**
 * True when the numbers describe a real option. Use it to leave out stored
 * data that should never have been saved, instead of letting pricing throw.
 */
export function isValidPriceInput(input: PriceInput): boolean {
  return inputProblem(input) === null;
}

function assertValidInput(input: PriceInput): void {
  const problem = inputProblem(input);
  if (problem !== null) throw new RangeError(problem);
}

/**
 * Prices one option with one rule:
 *
 *   cash = round( passengers × (miles × rate + taxes) )
 *
 * Taxes are added only when the rule says so and when they are in the rule's
 * currency; we never guess an exchange rate.
 */
export function priceWithRule(input: PriceInput, rule: PriceRule): CashPrice {
  assertValidInput(input);

  const rateMicro = toMicro(rule.ratePerMile);
  if (rateMicro <= 0) return { status: "hidden", rule };

  let taxesLeftOut: TaxesLeftOut | null = null;
  if (!rule.addTaxes) taxesLeftOut = "rule_excludes_taxes";
  else if (input.taxesCurrency !== rule.currency) taxesLeftOut = "currency_mismatch";

  const taxesMicro = taxesLeftOut === null ? toMicro(input.taxes) : 0;
  const perPassengerMicro = input.miles * rateMicro + taxesMicro;
  const totalMicro = perPassengerMicro * input.passengers;

  const total = fromMicro(roundToStep(totalMicro, rule.rounding));
  const perPassenger = fromMicro(roundToStep(perPassengerMicro, rule.rounding));

  let sum = `${wholeNumber.format(input.miles)} × ${formatRate(rule.ratePerMile)}`;
  if (taxesLeftOut === null) sum += ` + ${twoDecimals.format(input.taxes)}`;
  if (input.passengers > 1) sum = `${input.passengers} × (${sum})`;
  const explanation = `${sum} = ${twoDecimals.format(total)}`;

  return {
    status: "priced",
    total,
    perPassenger,
    currency: rule.currency,
    rule,
    taxesLeftOut,
    explanation,
  };
}

/** Finds the rule for an option and prices it. This is what every screen calls. */
export function priceOption(
  input: PriceInput,
  subject: RuleSubject,
  rules: readonly PriceRule[],
  at: Date,
): CashPrice {
  const rule = selectRule(rules, subject, at);
  if (rule === null) return { status: "no_rule" };
  return priceWithRule(input, rule);
}
