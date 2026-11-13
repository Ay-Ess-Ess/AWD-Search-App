import { describe, expect, it } from "vitest";
import {
  createRule,
  removeRule,
  reviseRule,
  undoLastChange,
  type RuleChangeContext,
} from "@/core/pricing";
import type { AuditEntry, PriceRuleDraft } from "@/core/types";
import { buildRuleHistory } from "./rule-history";

const T0 = new Date("2026-11-01T00:00:00.000Z");
const T1 = new Date("2026-11-05T00:00:00.000Z");
const T2 = new Date("2026-11-10T00:00:00.000Z");
const T3 = new Date("2026-11-12T00:00:00.000Z");

let idCounter = 0;
function contextAt(now: Date, userId: string): RuleChangeContext {
  return { now, userId, newId: () => `id-${(idCounter += 1)}` };
}

const defaultDraft: PriceRuleDraft = {
  airlineId: "a-united",
  match: { type: "default" },
  ratePerMile: 0.016,
  addTaxes: true,
  rounding: 0.01,
  currency: "USD",
};
const saverDraft: PriceRuleDraft = {
  ...defaultDraft,
  match: { type: "label", labels: ["Saver"] },
  ratePerMile: 0.018,
};

function auditEntry(overrides: Partial<AuditEntry>): AuditEntry {
  return {
    id: "audit-1",
    userId: "user-admin",
    action: "rule.removed",
    target: "United · label Saver",
    oldValue: "0.018",
    newValue: null,
    createdAt: T2.toISOString(),
    ...overrides,
  };
}

describe("buildRuleHistory", () => {
  it("is empty without rules", () => {
    expect(buildRuleHistory([], [])).toEqual([]);
  });

  it("lists a new rule as added, by the person who created it", () => {
    const { rules, created } = createRule([], defaultDraft, contextAt(T0, "user-owner"));

    expect(buildRuleHistory(rules, [])).toEqual([
      {
        id: created.id,
        lineageId: created.lineageId,
        kind: "created",
        when: T0.toISOString(),
        userId: "user-owner",
        rule: created,
        oldVersion: null,
        newVersion: created,
        isLatestOfRule: true,
      },
    ]);
  });

  it("lists every later version as a change from the version before it", () => {
    const added = createRule([], saverDraft, contextAt(T0, "user-owner"));
    const changed = reviseRule(
      added.rules,
      added.created.lineageId,
      { ...saverDraft, ratePerMile: 0.019 },
      contextAt(T1, "user-admin"),
    );

    const history = buildRuleHistory(changed.rules, []);

    expect(history.map((entry) => entry.kind)).toEqual(["updated", "created"]);
    expect(history[0]).toMatchObject({
      when: T1.toISOString(),
      userId: "user-admin",
      oldVersion: { ratePerMile: 0.018 },
      newVersion: { ratePerMile: 0.019 },
      isLatestOfRule: true,
    });
    expect(history[1].isLatestOfRule).toBe(false);
  });

  it("lists a removed rule with the person from the audit log", () => {
    const added = createRule([], saverDraft, contextAt(T0, "user-owner"));
    const removed = removeRule(added.rules, added.created.lineageId, contextAt(T2, "user-admin"));
    const audit = [
      auditEntry({ id: "audit-other", action: "rule.updated", userId: "user-owner" }),
      auditEntry({ id: "audit-removal", userId: "user-admin" }),
    ];

    const history = buildRuleHistory(removed.rules, audit);

    expect(history.map((entry) => entry.kind)).toEqual(["removed", "created"]);
    expect(history[0]).toMatchObject({
      when: T2.toISOString(),
      userId: "user-admin",
      oldVersion: { ratePerMile: 0.018 },
      newVersion: null,
      isLatestOfRule: true,
    });
    expect(history[1].isLatestOfRule).toBe(false);
  });

  it("leaves the person empty when the audit log has no entry for the removal", () => {
    const added = createRule([], saverDraft, contextAt(T0, "user-owner"));
    const removed = removeRule(added.rules, added.created.lineageId, contextAt(T2, "user-admin"));
    const audit = [auditEntry({ createdAt: T1.toISOString() })];

    expect(buildRuleHistory(removed.rules, audit)[0]).toMatchObject({
      kind: "removed",
      userId: null,
    });
  });

  it("finds the person who undid the creation of a rule", () => {
    const added = createRule([], saverDraft, contextAt(T0, "user-owner"));
    const undone = undoLastChange(
      added.rules,
      added.created.lineageId,
      contextAt(T2, "user-admin"),
    );
    const audit = [auditEntry({ action: "rule.undone", userId: "user-admin" })];

    expect(buildRuleHistory(undone.rules, audit)[0]).toMatchObject({
      kind: "removed",
      userId: "user-admin",
    });
  });

  it("shows a restored rule as changed again, not as removed", () => {
    const added = createRule([], saverDraft, contextAt(T0, "user-owner"));
    const removed = removeRule(added.rules, added.created.lineageId, contextAt(T1, "user-admin"));
    const restored = undoLastChange(
      removed.rules,
      added.created.lineageId,
      contextAt(T2, "user-owner"),
    );

    const history = buildRuleHistory(restored.rules, []);

    expect(history.map((entry) => entry.kind)).toEqual(["updated", "created"]);
    expect(history[0]).toMatchObject({ when: T2.toISOString(), isLatestOfRule: true });
  });

  it("mixes the rules into one list, newest first, with one undoable entry per rule", () => {
    const withDefault = createRule([], defaultDraft, contextAt(T0, "user-owner"));
    const withSaver = createRule(withDefault.rules, saverDraft, contextAt(T1, "user-owner"));
    const defaultChanged = reviseRule(
      withSaver.rules,
      withDefault.created.lineageId,
      { ...defaultDraft, ratePerMile: 0.017 },
      contextAt(T2, "user-admin"),
    );
    const saverChanged = reviseRule(
      defaultChanged.rules,
      withSaver.created.lineageId,
      { ...saverDraft, ratePerMile: 0.02 },
      contextAt(T3, "user-admin"),
    );

    const history = buildRuleHistory(saverChanged.rules, []);

    expect(history.map((entry) => entry.when)).toEqual([
      T3.toISOString(),
      T2.toISOString(),
      T1.toISOString(),
      T0.toISOString(),
    ]);
    expect(history.map((entry) => entry.isLatestOfRule)).toEqual([true, true, false, false]);
    expect(history.map((entry) => entry.rule.match.type)).toEqual([
      "label",
      "default",
      "label",
      "default",
    ]);
  });
});
