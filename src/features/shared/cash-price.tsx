"use client";

import { Tooltip } from "@/components/ui/tooltip";
import { formatMoney } from "@/core/format";
import type { CashPrice } from "@/core/pricing";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";

/**
 * The cash price of one option: the number we add to what the airline shows.
 * It is the strongest number on a row; hovering or focusing it shows the
 * calculation, for example "80,000 × 0.018 + 5.60 = 1,445.60".
 */
export function CashPriceTag({ price, className }: { price: CashPrice; className?: string }) {
  const t = useT();

  if (price.status !== "priced") {
    const reason = price.status === "hidden" ? t.pricing.hiddenReason : t.pricing.noRuleReason;
    return (
      <Tooltip content={reason}>
        <button
          type="button"
          aria-label={reason}
          className={cn("cursor-help rounded-sm px-1 text-fg-subtle", className)}
        >
          —
        </button>
      </Tooltip>
    );
  }

  const total = formatMoney(price.total, price.currency);
  const severalPassengers = price.total !== price.perPassenger;
  const taxesNote =
    price.taxesLeftOut === "rule_excludes_taxes"
      ? t.pricing.taxesNotAdded
      : price.taxesLeftOut === "currency_mismatch"
        ? t.pricing.taxesOtherCurrency
        : null;

  return (
    <Tooltip
      content={
        <span className="block space-y-0.5">
          <span className="block font-mono tabular-nums">{price.explanation}</span>
          {taxesNote ? <span className="block">{taxesNote}</span> : null}
        </span>
      }
    >
      <button
        type="button"
        aria-label={fill(t.pricing.showCalculation, { amount: total })}
        className={cn("cursor-help rounded-sm px-1 text-right", className)}
      >
        <span className="block font-semibold tabular-nums text-fg">{total}</span>
        {severalPassengers ? (
          <span className="block text-xs tabular-nums text-fg-muted">
            {fill(t.pricing.each, { amount: formatMoney(price.perPassenger, price.currency) })}
          </span>
        ) : null}
      </button>
    </Tooltip>
  );
}
