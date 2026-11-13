import { describe, expect, it } from "vitest";
import type { PriceRule, RuleMatch } from "@/core/types";
import { sortRulesForTable } from "./rule-order";

const AIRLINE_NAMES = new Map([
  ["a-united", "United"],
  ["a-american", "American"],
]);

function rule(id: string, airlineId: string, match: RuleMatch, effectiveFrom?: string): PriceRule {
  return {
    id,
    lineageId: `lineage-${id}`,
    airlineId,
    match,
    ratePerMile: 0.016,
    addTaxes: true,
    rounding: 0.01,
    currency: "USD",
    effectiveFrom: effectiveFrom ?? "2026-10-01T00:00:00.000Z",
    supersededAt: null,
    createdBy: "user-owner",
    createdAt: "2026-10-01T00:00:00.000Z",
  };
}

describe("sortRulesForTable", () => {
  it("orders by airline name, then labels, cabins and the default rule", () => {
    const rules = [
      rule("united-default", "a-united", { type: "default" }),
      rule("united-first", "a-united", { type: "cabin", cabin: "first" }),
      rule("american-default", "a-american", { type: "default" }),
      rule("united-saver", "a-united", { type: "label", labels: ["Saver"] }),
      rule("united-economy", "a-united", { type: "cabin", cabin: "economy" }),
      rule("united-promo", "a-united", { type: "label", labels: ["Promo"] }),
    ];

    expect(sortRulesForTable(rules, AIRLINE_NAMES).map((sorted) => sorted.id)).toEqual([
      "american-default",
      "united-promo",
      "united-saver",
      "united-economy",
      "united-first",
      "united-default",
    ]);
  });

  it("puts the active version before a scheduled change of the same rule", () => {
    const scheduled = rule(
      "b-scheduled",
      "a-united",
      { type: "default" },
      "2026-12-01T00:00:00.000Z",
    );
    const active = rule("a-active", "a-united", { type: "default" });

    expect(sortRulesForTable([scheduled, active], AIRLINE_NAMES)).toEqual([active, scheduled]);
  });

  it("does not change the list it was given", () => {
    const rules = [
      rule("united-default", "a-united", { type: "default" }),
      rule("american-default", "a-american", { type: "default" }),
    ];
    sortRulesForTable(rules, AIRLINE_NAMES);
    expect(rules[0].id).toBe("united-default");
  });
});
