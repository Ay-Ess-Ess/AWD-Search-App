import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/types";
import { en } from "@/i18n/messages/en";
import { auditCsv } from "./audit-csv";

const entry: AuditEntry = {
  id: "a1",
  userId: "user-dana",
  action: "rule.updated",
  target: 'United · label "Saver"',
  oldValue: "0.017",
  newValue: "0.018",
  createdAt: "2026-11-10T14:02:00.000Z",
};

describe("auditCsv", () => {
  it("writes a header and one quoted-where-needed line per entry", () => {
    const csv = auditCsv([entry], new Map([["user-dana", "Dana Petrescu"]]), en);
    const lines = csv.split("\r\n");

    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("When,Who,Area,Action,What,Old value,New value");
    expect(lines[1]).toBe(
      '2026-11-10T14:02:00.000Z,Dana Petrescu,Pricing,Changed pricing rule,"United · label ""Saver""",0.017,0.018',
    );
  });
});
