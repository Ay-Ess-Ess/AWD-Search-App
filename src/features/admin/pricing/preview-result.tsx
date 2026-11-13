"use client";

/**
 * The answer of the preview calculator: the cash price, the rule that was
 * used and the calculation, or a sentence that says why there is no price.
 */
import type { ReactNode } from "react";
import { formatRate, type CashPrice } from "@/core/pricing";
import type { Airline, PriceRule } from "@/core/types";
import { CashPriceTag } from "@/features/shared/cash-price";
import { fill, useT, type Messages } from "@/i18n";
import type { PreviewResult } from "./preview-price";
import { airlineNameOf, ruleName } from "./rule-words";

/** "United · Label contains Saver · 0.018 per mile". */
function ruleUsedText(t: Messages, airlines: readonly Airline[], rule: PriceRule): string {
  return fill(t.adminPricing.preview.ruleUsedText, {
    rule: ruleName(t, airlineNameOf(t, airlines, rule.airlineId), rule.match),
    rate: fill(t.pricing.perMile, { rate: formatRate(rule.ratePerMile) }),
  });
}

function ResultItem({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-fg-muted">{term}</dt>
      <dd className="mt-0.5 text-base break-words text-fg">{children}</dd>
    </div>
  );
}

/** The cash price, the rule behind it and the calculation, side by side. */
function PriceDetails({ price, airlines }: { price: CashPrice; airlines: readonly Airline[] }) {
  const t = useT();

  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      <ResultItem term={t.adminPricing.preview.result}>
        {/* -ml-1 lines the price up with the labels: the tag has its own small padding. */}
        <CashPriceTag price={price} className="-ml-1" />
      </ResultItem>

      <ResultItem term={t.adminPricing.preview.ruleUsed}>
        {price.status === "no_rule"
          ? t.adminPricing.preview.noRule
          : ruleUsedText(t, airlines, price.rule)}
      </ResultItem>

      {price.status === "priced" ? (
        <ResultItem term={t.adminPricing.preview.calculation}>
          <span className="tabular-nums">{price.explanation}</span>
        </ResultItem>
      ) : null}

      {price.status === "hidden" ? (
        <ResultItem term={t.adminPricing.preview.calculation}>
          {t.adminPricing.preview.hidden}
        </ResultItem>
      ) : null}
    </dl>
  );
}

export function PreviewResultView({
  result,
  airlines,
}: {
  result: PreviewResult;
  airlines: readonly Airline[];
}) {
  const t = useT();

  return (
    // The answer changes while somebody types in a field above. aria-live
    // tells screen readers about it without the focus having to move. The box
    // itself always stays on the page: a change is only announced inside a
    // box that was already there before the change.
    <div aria-live="polite" className="rounded-md bg-sunken p-3">
      {result.status === "invalid" ? (
        <p className="text-base text-fg-muted">{t.adminPricing.preview.invalid}</p>
      ) : (
        <PriceDetails price={result.price} airlines={airlines} />
      )}
    </div>
  );
}
