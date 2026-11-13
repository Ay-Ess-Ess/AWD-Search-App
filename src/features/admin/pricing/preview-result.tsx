"use client";

/**
 * The answer of the preview calculator, as in the design: the lime box with
 * the cash price in large digits and the calculation under it, then the rule
 * that was applied. When there is no price, the box says why.
 */
import { formatMoney } from "@/core/format";
import { formatRate } from "@/core/pricing";
import type { Airline, PriceRule } from "@/core/types";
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

export function PreviewResultView({
  result,
  airlines,
}: {
  result: PreviewResult;
  airlines: readonly Airline[];
}) {
  const t = useT();
  const texts = t.adminPricing.preview;

  let amount: string;
  let line: string;
  let rule: string | null = null;

  if (result.status === "invalid") {
    amount = "—";
    line = texts.invalid;
  } else if (result.price.status === "no_rule") {
    amount = "—";
    line = texts.noRule;
  } else if (result.price.status === "hidden") {
    amount = "—";
    line = texts.hidden;
    rule = ruleUsedText(t, airlines, result.price.rule);
  } else {
    amount = formatMoney(result.price.total, result.price.currency);
    line = result.price.explanation;
    rule = ruleUsedText(t, airlines, result.price.rule);
  }

  return (
    // The answer changes while somebody types in a field above. aria-live
    // tells screen readers about it without the focus having to move. The box
    // always stays on the page: a change is only announced inside a box that
    // was already there before the change.
    <div aria-live="polite" className="grid gap-3">
      <div className="rounded-field bg-accent px-3.5 py-3 text-on-accent">
        <div className="text-[11px] font-bold tracking-[0.08em] uppercase">{texts.result}</div>
        <div className="mt-0.5 font-mono text-[clamp(26px,3.6vw,32px)] leading-[1.1] font-bold tracking-[-0.04em] tabular-nums">
          {amount}
        </div>
        <div className="mt-1.5 font-mono text-xs font-medium break-words">{line}</div>
      </div>
      <p className="text-sm text-fg-muted">
        {texts.ruleUsed} <span className="font-bold text-fg">{rule ?? t.common.states.none}</span>
      </p>
    </div>
  );
}
