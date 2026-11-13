/**
 * The order of the rows in the rules table: by airline name, and inside an
 * airline from the most specific rule to the least specific one (award
 * labels, then cabins, then the default), which is also the order in which
 * the rules are tried when an option is priced.
 */
import { CABINS, type Id, type PriceRule, type RuleMatch, type RuleMatchType } from "@/core/types";

const MATCH_TYPE_ORDER: Record<RuleMatchType, number> = {
  label: 0,
  cabin: 1,
  default: 2,
};

/** Orders two rules of the same kind: cabins as on the search form, labels by their text. */
function compareSameKind(a: RuleMatch, b: RuleMatch): number {
  if (a.type === "cabin" && b.type === "cabin") {
    return CABINS.indexOf(a.cabin) - CABINS.indexOf(b.cabin);
  }
  if (a.type === "label" && b.type === "label") {
    return a.labels.join(", ").localeCompare(b.labels.join(", "));
  }
  return 0;
}

/**
 * Returns a sorted copy. `airlineNames` maps an airline id to its name; a
 * rule whose airline is not in the map is sorted as if its name were empty.
 */
export function sortRulesForTable(
  rules: readonly PriceRule[],
  airlineNames: ReadonlyMap<Id, string>,
): PriceRule[] {
  return [...rules].sort((a, b) => {
    const nameA = airlineNames.get(a.airlineId) ?? "";
    const nameB = airlineNames.get(b.airlineId) ?? "";
    const byAirline = nameA.localeCompare(nameB);
    if (byAirline !== 0) return byAirline;

    const byKind = MATCH_TYPE_ORDER[a.match.type] - MATCH_TYPE_ORDER[b.match.type];
    if (byKind !== 0) return byKind;

    const withinKind = compareSameKind(a.match, b.match);
    if (withinKind !== 0) return withinKind;

    // The active version comes before a scheduled change of the same rule.
    const byStart = Date.parse(a.effectiveFrom) - Date.parse(b.effectiveFrom);
    if (byStart !== 0) return byStart;

    // Never leave the order to chance: the same data must give the same table.
    return a.id.localeCompare(b.id);
  });
}
