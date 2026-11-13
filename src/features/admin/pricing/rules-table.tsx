"use client";

/**
 * The table of pricing rules that apply now or are scheduled to start, one
 * row per rule, with the Edit and Remove buttons.
 */
import { Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatDateTime } from "@/core/format";
import { currentRules, formatRate, isRuleScheduled } from "@/core/pricing";
import type { Airline, PriceRule } from "@/core/types";
import { describeMatch } from "@/features/shared/rule-text";
import { fill, useT } from "@/i18n";
import { sortRulesForTable } from "./rule-order";
import { airlineNameOf, roundingText } from "./rule-words";

export function RulesTable({
  rules,
  airlines,
  now,
  canManage,
  onEdit,
  onRemove,
}: {
  /** Every version of every rule; the table picks the ones to show. */
  rules: readonly PriceRule[];
  airlines: readonly Airline[];
  now: Date;
  /** False hides the Actions column. */
  canManage: boolean;
  onEdit: (rule: PriceRule) => void;
  onRemove: (rule: PriceRule) => void;
}) {
  const t = useT();
  const columns = t.adminPricing.rules.columns;

  const airlineNames = new Map(airlines.map((airline) => [airline.id, airline.name]));
  const rows = sortRulesForTable(currentRules(rules, now), airlineNames);

  if (rows.length === 0) {
    return <p className="p-4 text-sm text-fg-muted">{t.adminPricing.rules.empty}</p>;
  }

  return (
    <Table caption={t.adminPricing.rules.heading}>
      <THead>
        <Tr>
          <Th>{columns.airline}</Th>
          <Th>{columns.appliesTo}</Th>
          <Th align="right">{columns.rate}</Th>
          <Th>{columns.taxes}</Th>
          <Th>{columns.rounding}</Th>
          <Th>{columns.currency}</Th>
          <Th>{columns.effectiveFrom}</Th>
          {canManage ? <Th align="right">{columns.actions}</Th> : null}
        </Tr>
      </THead>
      <TBody>
        {rows.map((rule) => {
          const isDefault = rule.match.type === "default";
          const startsAt = formatDateTime(rule.effectiveFrom);

          return (
            <Tr key={rule.id}>
              <Td className="font-medium">{airlineNameOf(t, airlines, rule.airlineId)}</Td>
              <Td>{describeMatch(t, rule.match)}</Td>
              <Td numeric>
                {/* A zero rate is legal but unusual, so the row says in words what it does. */}
                {rule.ratePerMile <= 0 ? (
                  <Badge tone="warning" className="mr-2">
                    {t.adminPricing.rules.hidesPrice}
                  </Badge>
                ) : null}
                {formatRate(rule.ratePerMile)}
              </Td>
              <Td>
                {rule.addTaxes
                  ? t.adminPricing.rules.taxesAdded
                  : t.adminPricing.rules.taxesNotAdded}
              </Td>
              <Td className="whitespace-nowrap">{roundingText(t, rule.rounding)}</Td>
              <Td>{rule.currency}</Td>
              <Td className="whitespace-nowrap tabular-nums">
                {isRuleScheduled(rule, now) ? (
                  <Badge tone="accent">
                    {fill(t.adminPricing.rules.scheduled, { date: startsAt })}
                  </Badge>
                ) : (
                  startsAt
                )}
              </Td>
              {canManage ? (
                <Td align="right" className="whitespace-nowrap">
                  <IconButton
                    label={t.adminPricing.rules.edit}
                    size="sm"
                    onClick={() => onEdit(rule)}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={t.adminPricing.rules.remove}
                    size="sm"
                    disabled={isDefault}
                    // For a default rule the tooltip explains why the button is switched off.
                    title={
                      isDefault
                        ? t.adminPricing.rules.defaultCannotBeRemoved
                        : t.adminPricing.rules.remove
                    }
                    onClick={() => onRemove(rule)}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </IconButton>
                </Td>
              ) : null}
            </Tr>
          );
        })}
      </TBody>
    </Table>
  );
}
