import { describe, expect, it } from "vitest";
import type { PriceRule, PriceRuleDraft } from "../types";
import {
  cleanMatch,
  createRule,
  currentRules,
  findConflict,
  lineageVersions,
  needsSecondConfirmation,
  planUndo,
  rateChangeRatio,
  removeRule,
  reviseRule,
  undoLastChange,
  type RuleChangeContext,
} from "./rule-versions";
import { selectRule } from "./select-rule";

const T0 = new Date("2026-11-01T00:00:00.000Z");
const T1 = new Date("2026-11-05T00:00:00.000Z");
const T2 = new Date("2026-11-10T00:00:00.000Z");
const T3 = new Date("2026-11-12T00:00:00.000Z");
const NEXT_WEEK = "2026-11-17T00:00:00.000Z";
const AFTER_NEXT_WEEK = new Date("2026-11-20T00:00:00.000Z");

function contextAt(now: Date, userId = "user-admin"): RuleChangeContext {
  let counter = 0;
  const stamp = now.toISOString().slice(0, 10);
  return { now, userId, newId: () => `${stamp}-${(counter += 1)}` };
}

const saverDraft: PriceRuleDraft = {
  airlineId: "united",
  match: { type: "label", labels: ["Saver"] },
  ratePerMile: 0.018,
  addTaxes: true,
  rounding: 0.01,
  currency: "USD",
};

const saverSubject = {
  airlineId: "united",
  cabin: "business",
  awardLabel: "Saver Award",
  isPromo: false,
} as const;

function seed(): { rules: PriceRule[]; lineageId: string } {
  const { rules, created } = createRule([], saverDraft, contextAt(T0));
  return { rules, lineageId: created.lineageId };
}

describe("createRule", () => {
  it("adds a first version that applies immediately", () => {
    const { rules, created } = createRule([], saverDraft, contextAt(T0, "user-owner"));
    expect(rules).toHaveLength(1);
    expect(created).toMatchObject({
      ratePerMile: 0.018,
      effectiveFrom: T0.toISOString(),
      createdAt: T0.toISOString(),
      supersededAt: null,
      createdBy: "user-owner",
    });
    expect(created.id).not.toBe(created.lineageId);
  });

  it("ignores a start date in the past", () => {
    const { created } = createRule(
      [],
      { ...saverDraft, effectiveFrom: "2020-01-01T00:00:00.000Z" },
      contextAt(T0),
    );
    expect(created.effectiveFrom).toBe(T0.toISOString());
  });
});

describe("reviseRule", () => {
  it("adds a new version and closes the old one at the same moment", () => {
    const { rules, lineageId } = seed();
    const result = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.019 },
      contextAt(T1),
    );

    const versions = lineageVersions(result.rules, lineageId);
    expect(versions.map((version) => version.ratePerMile)).toEqual([0.018, 0.019]);
    expect(versions[0].supersededAt).toBe(T1.toISOString());
    expect(result.previous.ratePerMile).toBe(0.018);
    expect(selectRule(result.rules, saverSubject, T2)?.ratePerMile).toBe(0.019);
    // the original list is untouched
    expect(rules[0].supersededAt).toBeNull();
  });

  it("keeps the old rate until a scheduled change starts", () => {
    const { rules, lineageId } = seed();
    const result = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.02, effectiveFrom: NEXT_WEEK },
      contextAt(T1),
    );

    expect(selectRule(result.rules, saverSubject, T2)?.ratePerMile).toBe(0.018);
    expect(selectRule(result.rules, saverSubject, new Date(NEXT_WEEK))?.ratePerMile).toBe(0.02);
    expect(currentRules(result.rules, T2)).toHaveLength(2); // one active, one scheduled
  });

  it("replaces a scheduled change without leaving two active versions", () => {
    const { rules, lineageId } = seed();
    const scheduled = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.02, effectiveFrom: NEXT_WEEK },
      contextAt(T1),
    );
    const result = reviseRule(
      scheduled.rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.021 },
      contextAt(T2),
    );

    const afterChange = new Date(T2.getTime() + 1000);
    expect(currentRules(result.rules, afterChange).map((version) => version.ratePerMile)).toEqual([
      0.021,
    ]);
    expect(
      selectRule(result.rules, saverSubject, new Date("2026-12-01T00:00:00Z"))?.ratePerMile,
    ).toBe(0.021);
  });

  it("refuses to revise a rule that does not exist or was removed", () => {
    const { rules, lineageId } = seed();
    expect(() => reviseRule(rules, "nope", saverDraft, contextAt(T1))).toThrow();
    const removed = removeRule(rules, lineageId, contextAt(T1));
    expect(() => reviseRule(removed.rules, lineageId, saverDraft, contextAt(T2))).toThrow();
  });
});

describe("removeRule", () => {
  it("ends the rule but keeps its history", () => {
    const { rules, lineageId } = seed();
    const result = removeRule(rules, lineageId, contextAt(T1));

    expect(result.rules).toHaveLength(1);
    expect(result.rules[0].supersededAt).toBe(T1.toISOString());
    expect(selectRule(result.rules, saverSubject, T2)).toBeNull();
    expect(() => removeRule(result.rules, lineageId, contextAt(T2))).toThrow();
  });

  it("also cancels a scheduled change", () => {
    const { rules, lineageId } = seed();
    const scheduled = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.02, effectiveFrom: NEXT_WEEK },
      contextAt(T1),
    );
    const result = removeRule(scheduled.rules, lineageId, contextAt(T2));
    expect(currentRules(result.rules, new Date(T2.getTime() + 1000))).toEqual([]);
    expect(selectRule(result.rules, saverSubject, new Date("2026-12-01T00:00:00Z"))).toBeNull();
  });
});

describe("undoLastChange", () => {
  it("brings back the previous values as a new version", () => {
    const { rules, lineageId } = seed();
    const revised = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.03 },
      contextAt(T1),
    );
    const result = undoLastChange(revised.rules, lineageId, contextAt(T2, "user-owner"));

    expect(result.kind).toBe("restored_previous");
    expect(lineageVersions(result.rules, lineageId).map((version) => version.ratePerMile)).toEqual([
      0.018, 0.03, 0.018,
    ]);
    expect(selectRule(result.rules, saverSubject, new Date(T2.getTime() + 1000))).toMatchObject({
      ratePerMile: 0.018,
      createdBy: "user-owner",
    });
  });

  it("removes a rule that was only just created", () => {
    const { rules, lineageId } = seed();
    const result = undoLastChange(rules, lineageId, contextAt(T1));
    expect(result.kind).toBe("removed_new");
    expect(selectRule(result.rules, saverSubject, T2)).toBeNull();
  });

  it("restores a rule that was removed", () => {
    const { rules, lineageId } = seed();
    const removed = removeRule(rules, lineageId, contextAt(T1));
    const result = undoLastChange(removed.rules, lineageId, contextAt(T2));
    expect(result.kind).toBe("restored_removed");
    expect(selectRule(result.rules, saverSubject, new Date(T2.getTime() + 1000))?.ratePerMile).toBe(
      0.018,
    );
  });

  it("removes the rule again when the restore of a removed rule is undone", () => {
    const { rules, lineageId } = seed();
    const removed = removeRule(rules, lineageId, contextAt(T1));
    const restored = undoLastChange(removed.rules, lineageId, contextAt(T2));
    const undoneAgain = undoLastChange(restored.rules, lineageId, contextAt(T3));

    expect(undoneAgain.kind).toBe("removed_new");
    expect(selectRule(undoneAgain.rules, saverSubject, AFTER_NEXT_WEEK)).toBeNull();
  });

  it("brings back the rate that applied, not a planned one, after a removal", () => {
    const { rules, lineageId } = seed();
    const planned = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.03, effectiveFrom: NEXT_WEEK },
      contextAt(T1),
    );
    const removed = removeRule(planned.rules, lineageId, contextAt(T2));
    const result = undoLastChange(removed.rules, lineageId, contextAt(T3));

    expect(result.kind).toBe("restored_removed");
    if (result.kind !== "restored_removed") return;
    expect(result.created.ratePerMile).toBe(0.018);
    expect(selectRule(result.rules, saverSubject, new Date(T3.getTime() + 1000))?.ratePerMile).toBe(
      0.018,
    );
    // The planned change is not brought back: the old rate simply continues.
    expect(selectRule(result.rules, saverSubject, AFTER_NEXT_WEEK)?.ratePerMile).toBe(0.018);
    expect(currentRules(result.rules, T3)).toHaveLength(1);
  });

  it("brings back the rate that applied when the undone edit had cancelled a planned change", () => {
    const { rules, lineageId } = seed();
    const planned = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.03, effectiveFrom: NEXT_WEEK },
      contextAt(T1),
    );
    const editedNow = reviseRule(
      planned.rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.02 },
      contextAt(T2),
    );
    const result = undoLastChange(editedNow.rules, lineageId, contextAt(T3));

    expect(result.kind).toBe("restored_previous");
    expect(selectRule(result.rules, saverSubject, new Date(T3.getTime() + 1000))?.ratePerMile).toBe(
      0.018,
    );
    expect(selectRule(result.rules, saverSubject, AFTER_NEXT_WEEK)?.ratePerMile).toBe(0.018);
  });

  it("cancels a planned change and keeps the current rate", () => {
    const { rules, lineageId } = seed();
    const planned = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.03, effectiveFrom: NEXT_WEEK },
      contextAt(T1),
    );
    const result = undoLastChange(planned.rules, lineageId, contextAt(T2));

    expect(result.kind).toBe("restored_previous");
    expect(selectRule(result.rules, saverSubject, new Date(T2.getTime() + 1000))?.ratePerMile).toBe(
      0.018,
    );
    expect(selectRule(result.rules, saverSubject, AFTER_NEXT_WEEK)?.ratePerMile).toBe(0.018);
  });

  it("brings back the planned rate once its start date has passed", () => {
    const { rules, lineageId } = seed();
    const planned = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.03, effectiveFrom: NEXT_WEEK },
      contextAt(T1),
    );
    const removed = removeRule(planned.rules, lineageId, contextAt(T2));
    // Had the rule not been removed, the planned rate would apply by now.
    const result = undoLastChange(removed.rules, lineageId, contextAt(AFTER_NEXT_WEEK));

    expect(result.kind).toBe("restored_removed");
    const justAfter = new Date(AFTER_NEXT_WEEK.getTime() + 1000);
    expect(selectRule(result.rules, saverSubject, justAfter)?.ratePerMile).toBe(0.03);
  });

  it("keeps the start date of a rule that had not started yet", () => {
    const planned = createRule([], { ...saverDraft, effectiveFrom: NEXT_WEEK }, contextAt(T0));
    const lineageId = planned.created.lineageId;
    const editedNow = reviseRule(
      planned.rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.02 },
      contextAt(T1),
    );
    const result = undoLastChange(editedNow.rules, lineageId, contextAt(T2));

    expect(result.kind).toBe("restored_previous");
    // As before the edit: nothing applies until the planned start.
    expect(selectRule(result.rules, saverSubject, T3)).toBeNull();
    expect(selectRule(result.rules, saverSubject, AFTER_NEXT_WEEK)?.ratePerMile).toBe(0.018);
  });

  it("keeps the order of changes made in the same instant", () => {
    // Every change carries the same timestamp, and the ids sort backwards as
    // text. Neither may reorder the versions: the list order is the truth.
    const ids = ["z-lineage", "z-first", "m-second", "a-third"];
    const context: RuleChangeContext = {
      now: T1,
      userId: "user-admin",
      newId: () => ids.shift() ?? "spare",
    };

    const { rules, created } = createRule([], saverDraft, context);
    const lineageId = created.lineageId;
    const revised = reviseRule(rules, lineageId, { ...saverDraft, ratePerMile: 0.03 }, context);
    const undone = undoLastChange(revised.rules, lineageId, context);

    expect(undone.kind).toBe("restored_previous");
    expect(lineageVersions(undone.rules, lineageId).map((version) => version.id)).toEqual([
      "z-first",
      "m-second",
      "a-third",
    ]);
    expect(selectRule(undone.rules, saverSubject, T2)?.ratePerMile).toBe(0.018);
  });
});

describe("planUndo", () => {
  it("knows nothing about a rule that does not exist", () => {
    expect(planUndo([], "missing", T0)).toBeNull();
  });

  it("says that undoing a brand-new rule removes it", () => {
    const { rules, lineageId } = seed();
    expect(planUndo(rules, lineageId, T1)).toMatchObject({ kind: "remove" });
  });

  it("names the version whose values would come back, without changing anything", () => {
    const { rules, lineageId } = seed();
    const revised = reviseRule(
      rules,
      lineageId,
      { ...saverDraft, ratePerMile: 0.03 },
      contextAt(T1),
    );
    const before = structuredClone(revised.rules);

    const plan = planUndo(revised.rules, lineageId, T2);

    expect(plan).toMatchObject({ kind: "restore", ruleWasRemoved: false });
    if (plan?.kind !== "restore") return;
    expect(plan.version.ratePerMile).toBe(0.018);
    expect(plan.head.ratePerMile).toBe(0.03);
    expect(revised.rules).toEqual(before);
  });
});

describe("rate change checks", () => {
  it("measures the change as a share of the old rate", () => {
    expect(rateChangeRatio(0.016, 0.02)).toBeCloseTo(0.25);
    expect(rateChangeRatio(0.02, 0.016)).toBeCloseTo(-0.2);
    expect(rateChangeRatio(0, 0.016)).toBeNull();
  });

  it("asks for a second confirmation only above 20%", () => {
    expect(needsSecondConfirmation(0.016, 0.0192)).toBe(false); // exactly +20%
    expect(needsSecondConfirmation(0.016, 0.0193)).toBe(true);
    expect(needsSecondConfirmation(0.02, 0.016)).toBe(false); // exactly -20%
    expect(needsSecondConfirmation(0.02, 0.0159)).toBe(true);
    expect(needsSecondConfirmation(0.018, 0.018)).toBe(false);
    expect(needsSecondConfirmation(0.018, 0)).toBe(true); // hides every price
    expect(needsSecondConfirmation(0, 0.018)).toBe(true); // shows prices that were hidden
  });
});

describe("findConflict and cleanMatch", () => {
  it("spots a second rule for the same target", () => {
    const { rules, lineageId } = seed();
    const sameLabel: PriceRuleDraft = {
      ...saverDraft,
      match: { type: "label", labels: [" saver "] },
    };
    expect(findConflict(rules, sameLabel, T1)).toBe("duplicate_target");
    expect(findConflict(rules, sameLabel, T1, lineageId)).toBeNull(); // editing the rule itself
    expect(findConflict(rules, { ...saverDraft, match: { type: "default" } }, T1)).toBeNull();
    expect(findConflict(rules, { ...sameLabel, airlineId: "delta" }, T1)).toBeNull();
  });

  it("allows the target again after the rule was removed", () => {
    const { rules, lineageId } = seed();
    const removed = removeRule(rules, lineageId, contextAt(T1));
    expect(findConflict(removed.rules, saverDraft, T2)).toBeNull();
  });

  it("tidies label lists", () => {
    expect(cleanMatch({ type: "label", labels: [" Saver ", "saver", "", "Flash   sale"] })).toEqual(
      {
        type: "label",
        labels: ["Saver", "Flash sale"],
      },
    );
    expect(cleanMatch({ type: "cabin", cabin: "first" })).toEqual({
      type: "cabin",
      cabin: "first",
    });
  });
});
