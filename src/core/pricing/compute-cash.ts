import type { AwardOption, CurrencyCode, Id, PriceRule, RoundingStep } from "../types";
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

/**
 * True when an option shows a lower member/promo price (the "Cardmembers pay"
 * price), which the "promo" pricing tier targets.
 */
export function isPromoOption(option: Pick<AwardOption, "memberMiles">): boolean {
  return option.memberMiles !== undefined;
}

/**
 * Prices one award option with an airline's rules. A promo option (one with a
 * lower member price) is valued on the member miles and matched to the airline's
 * promo rule; every other option is valued on its standard miles. This keeps the
 * promo decision — which miles, which rule — in one place for every screen.
 */
export function priceAwardOption(
  option: AwardOption,
  airlineId: Id,
  passengers: number,
  rules: readonly PriceRule[],
  at: Date,
): CashPrice {
  const promo = isPromoOption(option);
  const input: PriceInput = {
    miles: promo ? (option.memberMiles ?? option.miles) : option.miles,
    taxes: option.taxes,
    taxesCurrency: option.taxesCurrency,
    passengers,
  };
  const subject: RuleSubject = {
    airlineId,
    cabin: option.cabin,
    awardLabel: option.awardLabel,
    isPromo: promo,
  };
  return priceOption(input, subject, rules, at);
}

/** One way to value an option: which miles, whether it is the promo, and the cash. */
export interface AwardQuote {
  isPromo: boolean;
  /** The miles this quote is priced on. */
  miles: number;
  price: CashPrice;
}

/** An option valued both ways: the cheaper `best`, plus the other quote to compare against. */
export interface AwardQuotes {
  /** The cheaper quote — the price to sell at and show as the main one. */
  best: AwardQuote;
  /**
   * The other quote, shown beside the main one so the price "with and without
   * promo" is visible. Null for an option without a promo, or when only one
   * side has a cash price (nothing to compare).
   */
  other: AwardQuote | null;
}

function quoteCashTotal(quote: AwardQuote): number | null {
  return quote.price.status === "priced" ? quote.price.total : null;
}

/**
 * Values an option both ways and makes the cheaper cash the main price. A promo
 * is not always the better buy: its lower member miles can be outweighed by a
 * higher promo rate. 80,000 × 0.018 (1,440) is dearer than 88,000 × 0.016
 * (1,408), so the standard price wins there. An option with no member price has
 * only its standard quote and no comparison.
 */
export function priceAwardQuotes(
  option: AwardOption,
  airlineId: Id,
  passengers: number,
  rules: readonly PriceRule[],
  at: Date,
): AwardQuotes {
  const base = { taxes: option.taxes, taxesCurrency: option.taxesCurrency, passengers };
  const standard: AwardQuote = {
    isPromo: false,
    miles: option.miles,
    price: priceOption(
      { ...base, miles: option.miles },
      { airlineId, cabin: option.cabin, awardLabel: option.awardLabel, isPromo: false },
      rules,
      at,
    ),
  };
  if (!isPromoOption(option)) return { best: standard, other: null };

  const memberMiles = option.memberMiles ?? option.miles;
  const promo: AwardQuote = {
    isPromo: true,
    miles: memberMiles,
    price: priceOption(
      { ...base, miles: memberMiles },
      { airlineId, cabin: option.cabin, awardLabel: option.awardLabel, isPromo: true },
      rules,
      at,
    ),
  };

  const standardCash = quoteCashTotal(standard);
  const promoCash = quoteCashTotal(promo);
  // The cheaper cash wins; a priced quote beats an unpriced one; a tie keeps the
  // standard price. The comparison only shows when both sides have a cash price.
  const promoWins = promoCash !== null && (standardCash === null || promoCash < standardCash);
  const best = promoWins ? promo : standard;
  const other = promoWins ? standard : promo;
  const comparable = standardCash !== null && promoCash !== null;
  return { best, other: comparable ? other : null };
}
