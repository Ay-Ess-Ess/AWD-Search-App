/**
 * The sentence shown in the "Large rate change" confirmation: the old rate,
 * the new rate and how big the step is.
 */
import { LOCALE } from "@/core/format";
import { formatRate, rateChangeRatio } from "@/core/pricing";
import { fill, type Messages } from "@/i18n";

const signedPercent = new Intl.NumberFormat(LOCALE, {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  // Always print the sign: "+25.0%" reads as a change, "25.0%" as a level.
  signDisplay: "exceptZero",
});

/** 0.25 becomes "+25.0%", -0.2 becomes "-20.0%". */
export function formatSignedPercent(ratio: number): string {
  return signedPercent.format(ratio);
}

export function largeChangeBody(t: Messages, oldRate: number, newRate: number): string {
  const from = formatRate(oldRate);
  const to = formatRate(newRate);
  const ratio = rateChangeRatio(oldRate, newRate);

  // No percentage exists for a change away from zero (it would divide by zero)...
  if (ratio === null) return fill(t.adminPricing.confirmLargeChange.bodyFromZero, { to });
  // ...and "-100.0%" says less than "cash prices will be hidden".
  if (ratio === -1) return fill(t.adminPricing.confirmLargeChange.bodyToZero, { from });

  return fill(t.adminPricing.confirmLargeChange.body, {
    from,
    to,
    change: formatSignedPercent(ratio),
  });
}
