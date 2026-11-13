import { describe, expect, it } from "vitest";
import type { Airline, PriceRule } from "@/core/types";
import {
  addLabels,
  checkRuleForm,
  exampleCashPrice,
  initialRuleFormValues,
  parseDateTimeLocal,
  parseDecimalInput,
  toDateTimeLocalValue,
  type RuleFormValues,
} from "./rule-form";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const LAST_MONTH = "2026-10-01T00:00:00.000Z";

const united: Airline = {
  id: "a-united",
  code: "united",
  name: "United",
  enabled: true,
  sitePatterns: [],
  connectorMinVersion: "1.0.0",
  lastOkAt: null,
  lastErrorAt: null,
};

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

const unitedDefault = rule();
const unitedSaver = rule({
  id: "rule-saver",
  lineageId: "lineage-saver",
  match: { type: "label", labels: ["Saver"] },
  ratePerMile: 0.018,
});
const rules = [unitedDefault, unitedSaver];

function values(overrides: Partial<RuleFormValues> = {}): RuleFormValues {
  return { ...initialRuleFormValues(null, [united], rules, NOW), ...overrides };
}

describe("parseDecimalInput", () => {
  it("reads a point or a comma as the decimal separator", () => {
    expect(parseDecimalInput("0.018")).toBe(0.018);
    expect(parseDecimalInput(" 0,018 ")).toBe(0.018);
    expect(parseDecimalInput(".5")).toBe(0.5);
    expect(parseDecimalInput("0")).toBe(0);
  });

  it("gives NaN for anything that is not a plain number", () => {
    for (const text of ["", "abc", "-0.01", "1,000.5", "1e3", "0.0.1"]) {
      expect(parseDecimalInput(text)).toBeNaN();
    }
  });
});

describe("date-and-time input values", () => {
  it("turns a moment into the input's text and back, to the minute", () => {
    const moment = new Date(2026, 10, 20, 9, 5);
    expect(toDateTimeLocalValue(moment)).toBe("2026-11-20T09:05");
    expect(parseDateTimeLocal("2026-11-20T09:05")?.getTime()).toBe(moment.getTime());
  });

  it("gives null while the input is empty or incomplete", () => {
    expect(parseDateTimeLocal("")).toBeNull();
    expect(parseDateTimeLocal("2026-11-20")).toBeNull();
  });
});

describe("addLabels", () => {
  it("adds typed labels, splitting a pasted list and dropping repeats", () => {
    expect(addLabels(["Saver"], " Promo, saver ,, Flash sale")).toEqual([
      "Saver",
      "Promo",
      "Flash sale",
    ]);
    expect(addLabels(["Saver"], "   ")).toEqual(["Saver"]);
  });
});

describe("initialRuleFormValues", () => {
  it("starts a new rule on a target the airline does not have yet", () => {
    expect(initialRuleFormValues(null, [united], [], NOW).matchType).toBe("default");
    expect(initialRuleFormValues(null, [united], rules, NOW).matchType).toBe("label");
  });

  it("fills the form from the rule that is edited", () => {
    expect(initialRuleFormValues(unitedSaver, [united], rules, NOW)).toMatchObject({
      airlineId: united.id,
      matchType: "label",
      labels: ["Saver"],
      rateText: "0.018",
      startsMode: "now",
    });
  });

  it("keeps the planned start of a change that has not started yet", () => {
    const scheduled = rule({ effectiveFrom: "2026-12-01T09:00:00.000Z" });
    const form = initialRuleFormValues(scheduled, [united], [scheduled], NOW);
    expect(form.startsMode).toBe("later");
    expect(parseDateTimeLocal(form.startsAtLocal)?.toISOString()).toBe("2026-12-01T09:00:00.000Z");
  });
});

describe("checkRuleForm", () => {
  it("builds a draft from valid values", () => {
    const check = checkRuleForm(
      values({
        matchType: "cabin",
        cabin: "first",
        rateText: "0,02",
        addTaxes: false,
        rounding: 5,
      }),
      rules,
      NOW,
    );
    expect(check).toEqual({
      ok: true,
      draft: {
        airlineId: united.id,
        match: { type: "cabin", cabin: "first" },
        ratePerMile: 0.02,
        addTaxes: false,
        rounding: 5,
        currency: "USD",
      },
    });
  });

  it("reports a rate that is missing, too high or too fine", () => {
    const messageFor = (rateText: string) => {
      const check = checkRuleForm(values({ matchType: "cabin", rateText }), rules, NOW);
      return check.ok ? null : check.errors.fields.ratePerMile;
    };
    expect(messageFor("")).toBe("rate");
    expect(messageFor("1.5")).toBe("rateTooHigh");
    expect(messageFor("0.0000001")).toBe("rateDecimals");
  });

  it("asks for at least one award label, and counts text that is still in the box", () => {
    const empty = checkRuleForm(values({ matchType: "label", rateText: "0.02" }), rules, NOW);
    expect(empty.ok ? null : empty.errors.fields["match.labels"]).toBe("labels");

    const typed = checkRuleForm(
      values({ matchType: "label", pendingLabel: "Promo", rateText: "0.02" }),
      rules,
      NOW,
    );
    expect(typed.ok && typed.draft.match).toEqual({ type: "label", labels: ["Promo"] });
  });

  it("refuses a second rule for the same target, but not the rule that is edited", () => {
    const form = values({ matchType: "label", labels: ["saver"], rateText: "0.02" });

    const asNewRule = checkRuleForm(form, rules, NOW);
    expect(asNewRule.ok ? null : asNewRule.errors.duplicateTarget).toBe(true);

    expect(checkRuleForm(form, rules, NOW, unitedSaver.lineageId).ok).toBe(true);
  });

  it("wants a later start to be in the future", () => {
    const base = { matchType: "cabin", rateText: "0.02", startsMode: "later" } as const;

    const past = checkRuleForm(values({ ...base, startsAtLocal: "2020-01-01T00:00" }), rules, NOW);
    expect(past.ok ? null : past.errors.startsAtInPast).toBe(true);

    const missing = checkRuleForm(values({ ...base, startsAtLocal: "" }), rules, NOW);
    expect(missing.ok ? null : missing.errors.startsAtInPast).toBe(true);

    const future = checkRuleForm(
      values({ ...base, startsAtLocal: "2030-01-01T00:00" }),
      rules,
      NOW,
    );
    expect(future.ok && future.draft.effectiveFrom).toBe(new Date(2030, 0, 1).toISOString());
  });
});

describe("exampleCashPrice", () => {
  it("prices 10,000 miles and 5.60 in taxes with the values in the form", () => {
    expect(exampleCashPrice(values({ rateText: "0.018" }))).toMatchObject({
      status: "priced",
      explanation: "10,000 × 0.018 + 5.60 = 185.60",
    });
    expect(
      exampleCashPrice(values({ rateText: "0.018", addTaxes: false, rounding: 5 })),
    ).toMatchObject({
      explanation: "10,000 × 0.018 = 180.00",
    });
  });

  it("hides the price at a rate of zero and gives nothing while the rate is not a number", () => {
    expect(exampleCashPrice(values({ rateText: "0" }))).toMatchObject({ status: "hidden" });
    expect(exampleCashPrice(values({ rateText: "" }))).toBeNull();
    expect(exampleCashPrice(values({ rateText: "abc" }))).toBeNull();
  });
});
