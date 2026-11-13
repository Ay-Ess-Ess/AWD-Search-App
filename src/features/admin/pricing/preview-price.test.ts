import { describe, expect, it } from "vitest";
import type { Airline, PriceRule } from "@/core/types";
import { computePreview, initialPreviewValues, type PreviewValues } from "./preview-price";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const LAST_MONTH = "2026-10-01T00:00:00.000Z";

function airline(id: string, code: string, name: string): Airline {
  return {
    id,
    code,
    name,
    enabled: true,
    sitePatterns: [],
    connectorMinVersion: "1.0.0",
    lastOkAt: null,
    lastErrorAt: null,
  };
}

const american = airline("a-american", "american", "American");
const united = airline("a-united", "united", "United");

function rule(overrides: Partial<PriceRule> = {}): PriceRule {
  return {
    id: "rule-default",
    lineageId: "lineage-default",
    airlineId: united.id,
    match: { type: "default" },
    ratePerMile: 0.016,
    addTaxes: true,
    rounding: 0.01,
    currency: "USD",
    effectiveFrom: LAST_MONTH,
    supersededAt: null,
    createdBy: "user-owner",
    createdAt: LAST_MONTH,
    ...overrides,
  };
}

const saver = rule({
  id: "rule-saver",
  lineageId: "lineage-saver",
  match: { type: "label", labels: ["Saver"] },
  ratePerMile: 0.018,
});
const rules = [rule(), saver];

function values(overrides: Partial<PreviewValues> = {}): PreviewValues {
  return { ...initialPreviewValues([american, united]), ...overrides };
}

describe("initialPreviewValues", () => {
  it("opens on United when it is in the list, otherwise on the first airline", () => {
    expect(initialPreviewValues([american, united]).airlineId).toBe(united.id);
    expect(initialPreviewValues([american]).airlineId).toBe(american.id);
    expect(initialPreviewValues([]).airlineId).toBe("");
  });
});

describe("computePreview", () => {
  it("prices the starting example with the Saver rule", () => {
    const result = computePreview(values(), rules, NOW);
    expect(result).toMatchObject({
      status: "ready",
      price: {
        status: "priced",
        total: 1445.6,
        rule: { id: saver.id },
        explanation: "80,000 × 0.018 + 5.60 = 1,445.60",
      },
    });
  });

  it("falls back to the default rule and multiplies by the passengers", () => {
    const result = computePreview(
      values({ awardLabel: "", milesText: "30000", taxesText: "5,60", passengersText: "2" }),
      rules,
      NOW,
    );
    expect(result).toMatchObject({
      status: "ready",
      price: { status: "priced", total: 971.2, perPassenger: 485.6 },
    });
  });

  it("adds the taxes in the currency of the rule that applies", () => {
    const euroRule = rule({ currency: "EUR" });
    const result = computePreview(values({ awardLabel: "" }), [euroRule], NOW);
    expect(result).toMatchObject({
      price: { status: "priced", currency: "EUR", taxesLeftOut: null },
    });
  });

  it("says so when no rule applies or the rule hides the price", () => {
    expect(computePreview(values({ airlineId: american.id }), rules, NOW)).toEqual({
      status: "ready",
      price: { status: "no_rule" },
    });
    expect(computePreview(values(), [rule({ ratePerMile: 0 })], NOW)).toMatchObject({
      status: "ready",
      price: { status: "hidden" },
    });
  });

  it("reports the fields that cannot be used", () => {
    expect(
      computePreview(
        values({ milesText: "80,000", taxesText: "", passengersText: "12" }),
        rules,
        NOW,
      ),
    ).toEqual({
      status: "invalid",
      errors: { miles: "miles", taxes: "taxes", passengers: "passengers" },
    });
  });
});
