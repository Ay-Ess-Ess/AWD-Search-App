"use client";

/**
 * The table inside the "History" card: one row per change to a pricing rule,
 * newest first, with an Undo button on the latest change of each rule.
 */
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { formatDateTime } from "@/core/format";
import type { Airline, Id, PriceRule, User } from "@/core/types";
import { fill, useT, type Messages } from "@/i18n";
import type { RuleHistoryEntry, RuleHistoryKind } from "./rule-history";
import { airlineNameOf, ruleName, ruleSummary } from "./rule-words";

// The word in the badge says what happened; the colour is only an extra hint.
const KIND_TONES: Record<RuleHistoryKind, BadgeTone> = {
  created: "success",
  updated: "accent",
  removed: "danger",
};

function kindText(t: Messages, kind: RuleHistoryKind): string {
  if (kind === "created") return t.adminPricing.history.created;
  if (kind === "updated") return t.adminPricing.history.updated;
  return t.adminPricing.history.removed;
}

/** The values of one version, or a dash when there are none (nothing before "Added", nothing after "Removed"). */
function VersionSummary({ version }: { version: PriceRule | null }) {
  const t = useT();

  if (version === null) {
    return (
      <>
        <span aria-hidden="true" className="text-fg-subtle">
          —
        </span>
        <VisuallyHidden>{t.adminPricing.history.noValue}</VisuallyHidden>
      </>
    );
  }
  return <span className="tabular-nums">{ruleSummary(t, version)}</span>;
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
  /** False hides the Actions column. */
  canManage: boolean;
  /** The rules whose latest change may not be undone, because the airline would lose its default rule. */
  undoBlocked: ReadonlySet<Id>;
  onUndo: (entry: RuleHistoryEntry) => void;
}) {
  const t = useT();
  const columns = t.adminPricing.history.columns;

  /** The person's name, or "Former member" when they are not on the team any more or nobody is on record. */
  function personName(userId: string | null): string {
    const person = team.find((member) => member.id === userId);
    return person === undefined ? t.common.unknownPerson : person.name;
  }

  return (
    <Table caption={t.adminPricing.history.heading}>
      <THead>
        <Tr>
          <Th>{columns.when}</Th>
          <Th>{columns.who}</Th>
          <Th>{columns.rule}</Th>
          <Th>{columns.change}</Th>
          <Th>{columns.oldValue}</Th>
          <Th>{columns.newValue}</Th>
          {canManage ? <Th align="right">{columns.actions}</Th> : null}
        </Tr>
      </THead>
      <TBody>
        {entries.map((entry) => {
          const name = ruleName(
            t,
            airlineNameOf(t, airlines, entry.rule.airlineId),
            entry.rule.match,
          );
          const undoWouldRemoveDefault = undoBlocked.has(entry.lineageId);

          return (
            <Tr key={entry.id}>
              <Td className="whitespace-nowrap tabular-nums">{formatDateTime(entry.when)}</Td>
              <Td>{personName(entry.userId)}</Td>
              <Td>{name}</Td>
              <Td>
                <Badge tone={KIND_TONES[entry.kind]}>{kindText(t, entry.kind)}</Badge>
              </Td>
              <Td>
                <VersionSummary version={entry.oldVersion} />
              </Td>
              <Td>
                <VersionSummary version={entry.newVersion} />
              </Td>
              {canManage ? (
                <Td align="right">
                  {entry.isLatestOfRule ? (
                    <Button
                      size="sm"
                      aria-label={fill(t.adminPricing.history.undoLabel, { rule: name })}
                      disabled={undoWouldRemoveDefault}
                      title={
                        undoWouldRemoveDefault
                          ? t.adminPricing.rules.defaultCannotBeRemoved
                          : undefined
                      }
                      onClick={() => onUndo(entry)}
                    >
                      {t.adminPricing.history.undo}
                    </Button>
                  ) : null}
                </Td>
              ) : null}
            </Tr>
          );
        })}
      </TBody>
    </Table>
  );
}
