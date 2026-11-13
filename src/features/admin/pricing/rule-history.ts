/**
 * Builds the History list of the Points pricing screen from the rule
 * versions themselves.
 *
 * Versions are never edited or deleted, so they already hold the whole story
 * of every rule: the first version is when the rule was added, each later
 * version is a change, and an end date on the newest version means the rule
 * was removed.
 */
import { lineageVersions } from "@/core/pricing";
import type { AuditEntry, Id, IsoDateTime, PriceRule } from "@/core/types";

export type RuleHistoryKind = "created" | "updated" | "removed";

export interface RuleHistoryEntry {
  /** Unique in the list; used as the row key. */
  id: string;
  lineageId: Id;
  kind: RuleHistoryKind;
  when: IsoDateTime;
  /** Null when nobody is on record for the change. */
  userId: Id | null;
  /** The version that names the rule in the "Rule" column (its airline and target). */
  rule: PriceRule;
  /** The values before the change. Null when the rule was added. */
  oldVersion: PriceRule | null;
  /** The values after the change. Null when the rule was removed. */
  newVersion: PriceRule | null;
  /** True for the newest entry of its rule: the only one that can be undone. */
  isLatestOfRule: boolean;
}

/**
 * A version does not record who ended it, but the audit log does. A rule is
 * ended by "Remove", or by undoing the change that added it (logged as
 * "rule.undone" with no new value). The entry is written at the very moment
 * the version ends, so the timestamp finds it.
 */
function findWhoRemoved(audit: readonly AuditEntry[], removedAt: IsoDateTime): Id | null {
  const entry = audit.find(
    (candidate) =>
      candidate.createdAt === removedAt &&
      (candidate.action === "rule.removed" ||
        (candidate.action === "rule.undone" && candidate.newValue === null)),
  );
  return entry === undefined ? null : entry.userId;
}

/** The entries of one rule, oldest first. */
function historyOfRule(
  versions: readonly PriceRule[],
  audit: readonly AuditEntry[],
): RuleHistoryEntry[] {
  const entries: RuleHistoryEntry[] = [];

  versions.forEach((version, index) => {
    const previous = index === 0 ? null : versions[index - 1];
    entries.push({
      id: version.id,
      lineageId: version.lineageId,
      kind: previous === null ? "created" : "updated",
      when: version.createdAt,
      userId: version.createdBy,
      rule: version,
      oldVersion: previous,
      newVersion: version,
      isLatestOfRule: false,
    });
  });

  const head = versions[versions.length - 1];
  if (head !== undefined && head.supersededAt !== null) {
    entries.push({
      id: `${head.id}:removed`,
      lineageId: head.lineageId,
      kind: "removed",
      when: head.supersededAt,
      userId: findWhoRemoved(audit, head.supersededAt),
      rule: head,
      oldVersion: head,
      newVersion: null,
      isLatestOfRule: false,
    });
  }

  const latest = entries[entries.length - 1];
  if (latest !== undefined) latest.isLatestOfRule = true;
  return entries;
}

/** Every change to every rule, newest first. */
export function buildRuleHistory(
  rules: readonly PriceRule[],
  audit: readonly AuditEntry[],
): RuleHistoryEntry[] {
  // A Set keeps the order in which the rules first appear and drops the repeats.
  const lineageIds = new Set(rules.map((rule) => rule.lineageId));

  // Each rule's entries are added newest first. The sort below is stable, so
  // two entries of one rule with the very same timestamp stay in that order.
  const entries: RuleHistoryEntry[] = [];
  for (const lineageId of lineageIds) {
    const ruleEntries = historyOfRule(lineageVersions(rules, lineageId), audit);
    entries.push(...ruleEntries.reverse());
  }

  return entries.sort((a, b) => Date.parse(b.when) - Date.parse(a.when));
}
