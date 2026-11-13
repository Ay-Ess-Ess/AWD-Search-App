import { describe, expect, it } from "vitest";
import type { PriceRule, RuleMatch } from "../types";
import { priceOption, priceWithRule, formatRate, type PriceInput } from "./compute-cash";
import { isRuleActive, selectRule, type RuleSubject } from "./select-rule";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const LAST_MONTH = "2026-10-01T00:00:00.000Z";

let nextId = 0;
function rule(overrides: Partial<PriceRule> & { match?: RuleMatch } = {}): PriceRule {
  nextId += 1;
  return {
    id: `rule-${nextId}`,
    lineageId: `lineage-${nextId}`,
    airlineId: "united",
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

const unitedDefault = rule();
const unitedSaver = rule({ match: { type: "label", labels: ["Saver"] }, ratePerMile: 0.018 });
const seedRules = [unitedDefault, unitedSaver];

function input(overrides: Partial<PriceInput> = {}): PriceInput {
  return { miles: 30_000, taxes: 5.6, taxesCurrency: "USD", passengers: 1, ...overrides };
}

function subject(overrides: Partial<RuleSubject> = {}): RuleSubject {
  return { airlineId: "united", cabin: "economy", awardLabel: null, ...overrides };
}

describe("the two examples from the plan", () => {
  it("prices 30,000 miles + 5.60 taxes at 0.016 as 485.60", () => {
    const price = priceOption(input(), subject(), seedRules, NOW);
    expect(price).toMatchObject({
      status: "priced",
      total: 485.6,
      perPassenger: 485.6,
      currency: "USD",
      taxesLeftOut: null,
      explanation: "30,000 × 0.016 + 5.60 = 485.60",
    });
    expect(price.status === "priced" && price.rule.id).toBe(unitedDefault.id);
  });

  it("prices 80,000 miles + 5.60 taxes with a Saver label at 0.018 as 1,445.60", () => {
    const price = priceOption(
      input({ miles: 80_000 }),
      subject({ cabin: "business", awardLabel: "Saver Award" }),
      seedRules,
      NOW,
    );
    expect(price).toMatchObject({
      status: "priced",
      total: 1445.6,
      explanation: "80,000 × 0.018 + 5.60 = 1,445.60",
    });
    expect(price.status === "priced" && price.rule.id).toBe(unitedSaver.id);
  });
});

describe("priceWithRule", () => {
  it("shows no cash price when the rate is zero", () => {
    const hidden = rule({ ratePerMile: 0 });
    expect(priceWithRule(input(), hidden)).toEqual({ status: "hidden", rule: hidden });
  });

  it("leaves taxes out when the rule says so", () => {
    const price = priceWithRule(
      input({ miles: 80_000 }),
      rule({ ratePerMile: 0.018, addTaxes: false }),
    );
    expect(price).toMatchObject({
      status: "priced",
      total: 1440,
      taxesLeftOut: "rule_excludes_taxes",
      explanation: "80,000 × 0.018 = 1,440.00",
    });
  });

  it("never converts currencies: taxes in another currency are left out", () => {
    const price = priceWithRule(input({ taxesCurrency: "EUR" }), rule());
    expect(price).toMatchObject({
      status: "priced",
      total: 480,
      taxesLeftOut: "currency_mismatch",
    });
  });

  it("multiplies by the number of passengers", () => {
    const price = priceWithRule(
      input({ miles: 80_000, passengers: 2 }),
      rule({ ratePerMile: 0.018 }),
    );
    expect(price).toMatchObject({
      status: "priced",
      total: 2891.2,
      perPassenger: 1445.6,
      explanation: "2 × (80,000 × 0.018 + 5.60) = 2,891.20",
    });
  });

  it("rounds half up to the cent without floating point surprises", () => {
    // 201 × 0.005 = 1.005, which naive floating point rounds down to 1.00.
    expect(
      priceWithRule(input({ miles: 201, taxes: 0 }), rule({ ratePerMile: 0.005 })),
    ).toMatchObject({
      total: 1.01,
    });
    // 12,345 × 0.0155 = 191.3475
    expect(
      priceWithRule(input({ miles: 12_345, taxes: 0 }), rule({ ratePerMile: 0.0155 })),
    ).toMatchObject({ total: 191.35 });
  });

  it("rounds to the nearest whole unit, 5 or 10 when asked", () => {
    const base = input({ miles: 80_000 }); // 1,445.60 before rounding
    expect(priceWithRule(base, rule({ ratePerMile: 0.018, rounding: 1 }))).toMatchObject({
      total: 1446,
      explanation: "80,000 × 0.018 + 5.60 = 1,446.00",
    });
    expect(priceWithRule(base, rule({ ratePerMile: 0.018, rounding: 5 }))).toMatchObject({
      total: 1445,
    });
    expect(priceWithRule(base, rule({ ratePerMile: 0.018, rounding: 10 }))).toMatchObject({
      total: 1450,
    });
    // exactly halfway goes up: 1,442.50 → 1,445 at step 5
    expect(
      priceWithRule(
        input({ miles: 80_000, taxes: 2.5 }),
        rule({ ratePerMile: 0.018, rounding: 5 }),
      ),
    ).toMatchObject({ total: 1445 });
  });

  it("handles an award that costs no miles", () => {
    expect(priceWithRule(input({ miles: 0 }), rule())).toMatchObject({
      status: "priced",
      total: 5.6,
    });
  });

  it("rejects numbers that cannot be a real option", () => {
    expect(() => priceWithRule(input({ miles: -1 }), rule())).toThrow(RangeError);
    expect(() => priceWithRule(input({ miles: 1.5 }), rule())).toThrow(RangeError);
    expect(() => priceWithRule(input({ taxes: Number.NaN }), rule())).toThrow(RangeError);
    expect(() => priceWithRule(input({ passengers: 0 }), rule())).toThrow(RangeError);
  });

  it("prints rates without trailing zeros", () => {
    expect(formatRate(0.018)).toBe("0.018");
    expect(formatRate(0.02)).toBe("0.02");
    expect(formatRate(0.0155)).toBe("0.0155");
  });
});

describe("selectRule", () => {
  const cabinRule = rule({ match: { type: "cabin", cabin: "business" }, ratePerMile: 0.017 });
  const rules = [unitedDefault, unitedSaver, cabinRule];

  it("prefers an award label match over a cabin match over the default", () => {
    expect(selectRule(rules, subject({ cabin: "business", awardLabel: "Saver Award" }), NOW)).toBe(
      unitedSaver,
    );
    expect(
      selectRule(rules, subject({ cabin: "business", awardLabel: "Everyday Award" }), NOW),
    ).toBe(cabinRule);
    expect(
      selectRule(rules, subject({ cabin: "economy", awardLabel: "Everyday Award" }), NOW),
    ).toBe(unitedDefault);
  });

  it("matches labels as a case-insensitive 'contains'", () => {
    expect(selectRule(rules, subject({ awardLabel: "  business SAVER   award " }), NOW)).toBe(
      unitedSaver,
    );
    expect(selectRule(rules, subject({ awardLabel: null }), NOW)).toBe(unitedDefault);
    expect(selectRule(rules, subject({ awardLabel: "" }), NOW)).toBe(unitedDefault);
  });

  it("lets one rule list several labels", () => {
    const promo = rule({
      match: { type: "label", labels: ["Promo", "Flash sale"] },
      ratePerMile: 0.019,
    });
    expect(
      selectRule([unitedDefault, promo], subject({ awardLabel: "Flash Sale fare" }), NOW),
    ).toBe(promo);
  });

  it("ignores empty labels instead of matching everything", () => {
    const empty = rule({ match: { type: "label", labels: ["", "   "] }, ratePerMile: 0.5 });
    expect(selectRule([unitedDefault, empty], subject({ awardLabel: "Saver Award" }), NOW)).toBe(
      unitedDefault,
    );
  });

  it("prefers the longest matching label, then the newest rule", () => {
    const longer = rule({ match: { type: "label", labels: ["Saver Award"] }, ratePerMile: 0.02 });
    expect(selectRule([unitedSaver, longer], subject({ awardLabel: "Saver Award" }), NOW)).toBe(
      longer,
    );

    const newer = rule({
      match: { type: "label", labels: ["saver"] },
      ratePerMile: 0.021,
      effectiveFrom: "2026-11-01T00:00:00.000Z",
    });
    expect(selectRule([unitedSaver, newer], subject({ awardLabel: "Saver Award" }), NOW)).toBe(
      newer,
    );
  });

  it("only uses rules that have started and have not been replaced", () => {
    const future = rule({
      match: { type: "label", labels: ["Saver"] },
      ratePerMile: 0.03,
      effectiveFrom: "2026-12-01T00:00:00.000Z",
    });
    const replaced = rule({
      match: { type: "label", labels: ["Saver"] },
      ratePerMile: 0.04,
      supersededAt: "2026-11-01T00:00:00.000Z",
    });
    expect(isRuleActive(future, NOW)).toBe(false);
    expect(isRuleActive(replaced, NOW)).toBe(false);
    expect(
      selectRule([unitedDefault, future, replaced], subject({ awardLabel: "Saver" }), NOW),
    ).toBe(unitedDefault);
    // ... and the future rule does apply once its start date has passed
    expect(
      selectRule(
        [unitedDefault, future],
        subject({ awardLabel: "Saver" }),
        new Date("2026-12-02T00:00:00Z"),
      ),
    ).toBe(future);
  });

  it("keeps a version active until a scheduled replacement starts", () => {
    const endsNextWeek = rule({ supersededAt: "2026-11-20T00:00:00.000Z" });
    expect(isRuleActive(endsNextWeek, NOW)).toBe(true);
    expect(isRuleActive(endsNextWeek, new Date("2026-11-20T00:00:00.000Z"))).toBe(false);
  });

  it("never uses another airline's rules", () => {
    const other = rule({ airlineId: "delta", ratePerMile: 0.012 });
    expect(selectRule([other], subject(), NOW)).toBeNull();
    expect(priceOption(input(), subject(), [other], NOW)).toEqual({ status: "no_rule" });
  });
});
