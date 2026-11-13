"use client";

/**
 * The list inside the "Change history" card, as in the design: one row per
 * change to a pricing rule, newest first, with the rule's name, the old and
 * the new rate, who changed it and when, and Undo on the latest change of
 * each rule.
 */
import { Button } from "@/components/ui/button";
import { formatShortDateTime } from "@/core/format";
import { formatRate } from "@/core/pricing";
import type { Airline, Id, PriceRule, User } from "@/core/types";
import { fill, useT, type Messages } from "@/i18n";
import type { RuleHistoryEntry } from "./rule-history";
import { airlineNameOf, ruleName, ruleSummary } from "./rule-words";

/** The rate of a version, or "new rule" / "deleted" when there is no version on that side. */
function rateText(t: Messages, version: PriceRule | null, missing: string): string {
  return version === null ? missing : formatRate(version.ratePerMile);
}

export function HistoryTable({
  entries,
  airlines,
  team,
  canManage,
  undoBlocked,
  onUndo,
}: {
  entries: readonly RuleHistoryEntry[];
  airlines: readonly Airline[];
  team: readonly User[];
  /** False hides the Undo buttons. */
  canManage: boolean;
  /** The rules whose latest change may not be undone, because the airline would lose its default rule. */
  undoBlocked: ReadonlySet<Id>;
  onUndo: (entry: RuleHistoryEntry) => void;
}) {
  const t = useT();
  const texts = t.adminPricing.history;

  /** The person's name, or "Former member" when they are not on the team any more or nobody is on record. */
  function personName(userId: string | null): string {
    const person = team.find((member) => member.id === userId);
    return person === undefined ? t.common.unknownPerson : person.name;
  }

  return (
    <ul aria-label={texts.heading}>
      {entries.map((entry) => {
        const name = ruleName(
          t,
          airlineNameOf(t, airlines, entry.rule.airlineId),
          entry.rule.match,
        );
        const undoWouldRemoveDefault = undoBlocked.has(entry.lineageId);
        // The full values of both versions, for the tooltip: the rate is only part of a change.
        const details = [entry.oldVersion, entry.newVersion]
          .map((version) => (version === null ? "—" : ruleSummary(t, version)))
          .join(" → ");

        return (
          <li
            key={entry.id}
            className="flex items-center justify-between gap-2.5 border-t border-border py-2.5"
          >
            <div className="min-w-0">
              <div className="font-bold break-words">{name}</div>
              <div title={details} className="font-mono text-sm font-medium tabular-nums">
                {rateText(t, entry.oldVersion, texts.newRule)} →{" "}
                {rateText(t, entry.newVersion, texts.deleted)}
              </div>
              <div className="text-sm text-fg-muted">
                {personName(entry.userId)} ·{" "}
                <time dateTime={entry.when}>{formatShortDateTime(entry.when)}</time>
              </div>
            </div>
            {canManage && entry.isLatestOfRule ? (
              <Button
                size="sm"
                className="shrink-0 font-bold"
                aria-label={fill(texts.undoLabel, { rule: name })}
                disabled={undoWouldRemoveDefault}
                title={
                  undoWouldRemoveDefault ? t.adminPricing.rules.defaultCannotBeRemoved : undefined
                }
                onClick={() => onUndo(entry)}
              >
                {texts.undo}
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
