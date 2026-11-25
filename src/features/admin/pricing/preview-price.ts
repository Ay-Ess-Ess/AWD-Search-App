/**
 * The preview calculator without React: reads what was typed and prices it
 * with the real rules, exactly as the extension's overlay will.
 */
import { priceOption, selectRule, type CashPrice, type RuleSubject } from "@/core/pricing";
import type { Airline, Cabin, CurrencyCode, Id, PriceRule } from "@/core/types";
import { fieldErrors, previewInputSchema, type ValidationMessageKey } from "@/core/validation";
import { parseDecimalInput } from "./rule-form";

export interface PreviewValues {
  airlineId: Id;
  cabin: Cabin;
  awardLabel: string;
  /** True to price it as a promo award (a lower member price is offered). */
  isPromo: boolean;
  /** The number fields keep their text exactly as typed. */
  milesText: string;
  taxesText: string;
  passengersText: string;
}

export type PreviewResult =
  /** Miles, taxes or passengers cannot be used yet. `errors` is keyed by "miles", "taxes", "passengers". */
  | { status: "invalid"; errors: Record<string, ValidationMessageKey> }
  | { status: "ready"; price: CashPrice };

/** The code that links an airline to its connector; the preview opens on this airline. */
const FIRST_AIRLINE_CODE = "united";

/** Used for the taxes when no rule applies, so there is no rule currency to copy. */
const FALLBACK_CURRENCY: CurrencyCode = "USD";

/** What the calculator shows when the page opens: the example from the product plan. */
export function initialPreviewValues(airlines: readonly Airline[]): PreviewValues {
  const firstAirline =
    airlines.find((airline) => airline.code === FIRST_AIRLINE_CODE) ?? airlines[0];
  return {
    airlineId: firstAirline?.id ?? "",
    cabin: "business",
    awardLabel: "Saver Award",
    isPromo: false,
    milesText: "80000",
    taxesText: "5.60",
    passengersText: "1",
  };
}

const WHOLE_NUMBER = /^\d+$/;

/** "80000" becomes 80000. Anything but digits gives NaN, which the schema then refuses. */
function parseWholeNumber(text: string): number {
  const trimmed = text.trim();
  return WHOLE_NUMBER.test(trimmed) ? Number(trimmed) : Number.NaN;
}

export function computePreview(
  values: PreviewValues,
  rules: readonly PriceRule[],
  now: Date,
): PreviewResult {
  const parsed = previewInputSchema.safeParse({
    miles: parseWholeNumber(values.milesText),
    taxes: parseDecimalInput(values.taxesText),
    passengers: parseWholeNumber(values.passengersText),
  });
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error) };

  const awardLabel = values.awardLabel.trim();
  const subject: RuleSubject = {
    airlineId: values.airlineId,
    cabin: values.cabin,
    awardLabel: awardLabel === "" ? null : awardLabel,
    isPromo: values.isPromo,
  };

  // The calculator has no currency field. The taxes are taken to be in the
  // currency of the rule that applies, so a rule that adds taxes shows them.
  const rule = selectRule(rules, subject, now);
  const taxesCurrency = rule === null ? FALLBACK_CURRENCY : rule.currency;

  const price = priceOption({ ...parsed.data, taxesCurrency }, subject, rules, now);
  return { status: "ready", price };
}
