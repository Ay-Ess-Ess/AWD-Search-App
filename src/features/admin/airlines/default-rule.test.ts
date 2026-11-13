import { describe, expect, it } from "vitest";
import type { Airline, PriceRule, RuleMatch } from "@/core/types";
import { airlinesMissingDefaultRule, hasActiveDefaultRule } from "./default-rule";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const LAST_MONTH = "2026-10-13T12:00:00.000Z";
const YESTERDAY = "2026-11-12T12:00:00.000Z";
const NEXT_WEEK = "2026-11-20T12:00:00.000Z";

function airline(id: string, enabled: boolean): Airline {
  return {
    id,
    code: id,
    name: id,
    enabled,
    sitePatterns: [],
    connectorMinVersion: "1.0.0",
    lastOkAt: null,
    lastErrorAt: null,
  };
}

function rule(airlineId: string, match: RuleMatch, changes: Partial<PriceRule> = {}): PriceRule {
  return {
    id: `${airlineId}-${match.type}`,
    lineageId: `${airlineId}-${match.type}`,
    airlineId,
    match,
    ratePerMile: 0.016,
    addTaxes: true,
    rounding: 0.01,
    currency: "USD",
    effectiveFrom: LAST_MONTH,
    supersededAt: null,
    createdBy: "user-owner",
    createdAt: LAST_MONTH,
    ...changes,
  };
}

describe("hasActiveDefaultRule", () => {
  it("is true when the airline has a default rule that has started", () => {
    const rules = [rule("united", { type: "default" })];
    expect(hasActiveDefaultRule(rules, "united", NOW)).toBe(true);
  });

  it("ignores cabin and label rules", () => {
    const rules = [
      rule("united", { type: "cabin", cabin: "business" }),
      rule("united", { type: "label", labels: ["Saver"] }),
    ];
    expect(hasActiveDefaultRule(rules, "united", NOW)).toBe(false);
  });

  it("ignores the default rule of another airline", () => {
    const rules = [rule("american", { type: "default" })];
    expect(hasActiveDefaultRule(rules, "united", NOW)).toBe(false);
  });

  it("ignores a default rule that was removed", () => {
    const rules = [rule("united", { type: "default" }, { supersededAt: YESTERDAY })];
    expect(hasActiveDefaultRule(rules, "united", NOW)).toBe(false);
  });

  it("ignores a default rule that only starts in the future", () => {
    const rules = [rule("united", { type: "default" }, { effectiveFrom: NEXT_WEEK })];
    expect(hasActiveDefaultRule(rules, "united", NOW)).toBe(false);
  });
});

describe("airlinesMissingDefaultRule", () => {
  it("lists only the airlines that are on and have no active default rule", () => {
    const united = airline("united", true);
    const american = airline("american", true);
    const airCanada = airline("aircanada", false);
    const rules = [
      rule("united", { type: "default" }),
      rule("american", { type: "cabin", cabin: "economy" }),
    ];

    expect(airlinesMissingDefaultRule([united, american, airCanada], rules, NOW)).toEqual([
      american,
    ]);
  });

  it("returns nothing when every airline that is on has a default rule", () => {
    const rules = [rule("united", { type: "default" })];
    expect(airlinesMissingDefaultRule([airline("united", true)], rules, NOW)).toEqual([]);
  });
});
