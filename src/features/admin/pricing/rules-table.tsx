"use client";

/**
 * The list of pricing rules that apply now or are scheduled to start, as in
 * the design: one row per rule (airline, a tag for what it applies to, the
 * rate, taxes, rounding and since when). Pressing a row opens it in the editor.
 */
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { formatShortDate } from "@/core/format";
import { currentRules, formatRate, isRuleScheduled } from "@/core/pricing";
import type { Airline, PriceRule } from "@/core/types";
import { describeMatch } from "@/features/shared/rule-text";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { sortRulesForTable } from "./rule-order";
import { airlineNameOf, roundingText, ruleName } from "./rule-words";

/** Seven columns on a wide screen; on a narrow one the cells wrap onto two lines. */
const GRID_CLASSES =
  "min-[1180px]:grid min-[1180px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_80px_104px_120px_110px_52px] min-[1180px]:gap-3.5";

export function RulesTable({
  rules,
  airlines,
  now,
  canManage,
  onEdit,
}: {
  /** Every version of every rule; the list picks the ones to show. */
  rules: readonly PriceRule[];
  airlines: readonly Airline[];
  now: Date;
  /** False shows the rules without opening them. */
  canManage: boolean;
  onEdit: (rule: PriceRule) => void;
}) {
  const t = useT();
  const columns = t.adminPricing.rules.columns;

  const airlineNames = new Map(airlines.map((airline) => [airline.id, airline.name]));
  const rows = sortRulesForTable(currentRules(rules, now), airlineNames);

  return (
    <section
      aria-label={t.adminPricing.rules.heading}
      className="overflow-hidden rounded-lg border border-border bg-surface"
    >
      {rows.length === 0 ? (
        <p className="p-4 text-fg-muted">{t.adminPricing.rules.empty}</p>
      ) : (
        <>
          {/* The column titles are for the eye; every row names its own values for screen readers. */}
          <div
            aria-hidden="true"
            className={cn("label-caps hidden bg-sunken px-4 py-2.5", GRID_CLASSES)}
          >
            <span>{columns.airline}</span>
            <span>{columns.appliesTo}</span>
            <span>{columns.rate}</span>
            <span>{columns.taxes}</span>
            <span>{columns.rounding}</span>
            <span>{columns.since}</span>
            <span />
          </div>
          <ul>
            {rows.map((rule) => (
              <li key={rule.id} className="-mt-px border-t border-border">
                <RuleRow
                  rule={rule}
                  airlineName={airlineNameOf(t, airlines, rule.airlineId)}
                  now={now}
                  canManage={canManage}
                  onEdit={onEdit}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function RuleRow({
  rule,
  airlineName,
  now,
  canManage,
  onEdit,
}: {
  rule: PriceRule;
  airlineName: string;
  now: Date;
  canManage: boolean;
  onEdit: (rule: PriceRule) => void;
}) {
  const t = useT();
  const isDefault = rule.match.type === "default";
  const scheduled = isRuleScheduled(rule, now);
  const since = formatShortDate(rule.effectiveFrom);

  const cells: ReactNode = (
    <>
      <span className="flex-[1_1_130px] text-base font-extrabold">{airlineName}</span>
      <span className="min-w-0 flex-[1.4_1_170px]">
        <Badge tone={isDefault ? "neutral" : "accent"} className="max-w-full truncate">
          {describeMatch(t, rule.match)}
        </Badge>
      </span>
      <span className="flex-[0_0_90px] font-mono text-[15px] font-bold">
        {rule.ratePerMile <= 0 ? t.adminPricing.rules.hidesPrice : formatRate(rule.ratePerMile)}
      </span>
      {/* On a narrow screen the remaining cells start a second line. */}
      <span className="h-0 basis-full min-[1180px]:hidden" />
      <span className="flex-[0_0_100px]">
        {rule.addTaxes ? t.adminPricing.rules.taxesAdded : t.adminPricing.rules.taxesNotAdded}
      </span>
      <span className="flex-[0_0_110px]">{roundingText(t, rule.rounding)}</span>
      <span className="flex-[0_0_110px] text-fg-muted">
        {scheduled ? (
          <Badge tone="accent">{fill(t.adminPricing.rules.scheduled, { date: since })}</Badge>
        ) : (
          since
        )}
      </span>
      <span className="ml-auto flex-[0_0_46px] text-right font-bold text-fg-muted">
        {canManage ? (
          <>
            {t.adminPricing.rules.edit} <span aria-hidden="true">→</span>
          </>
        ) : null}
      </span>
    </>
  );

  const rowClasses = cn(
    "flex min-h-[52px] w-full flex-wrap items-center gap-x-4 gap-y-0.5 px-4 py-3 text-left text-[0.875rem] text-fg",
    GRID_CLASSES,
  );

  if (!canManage) return <div className={rowClasses}>{cells}</div>;

  return (
    <button
      type="button"
      aria-label={fill(t.adminPricing.rules.editLabel, {
        rule: ruleName(t, airlineName, rule.match),
      })}
      onClick={() => onEdit(rule)}
      className={cn(rowClasses, "cursor-pointer transition-colors duration-150 hover:bg-sunken")}
    >
      {cells}
    </button>
  );
}
