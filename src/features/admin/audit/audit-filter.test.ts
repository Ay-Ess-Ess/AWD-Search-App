import { describe, expect, it } from "vitest";

import type { AuditEntry, User } from "@/core/types";

import {
  auditArea,
  filterAuditEntries,
  hasActiveFilters,
  newestFirst,
  NO_FILTERS,
  peopleInLog,
} from "./audit-filter";

/**
 * Builds the moment from LOCAL date parts, the way the admin's own clock
 * shows it, so the tests give the same answer in every time zone.
 */
function localMoment(year: number, month: number, day: number, hour: number): string {
  return new Date(year, month - 1, day, hour, 30).toISOString();
}

function entry(id: string, changes: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id,
    userId: "olivia",
    action: "settings.updated",
    target: "Notice banner",
    oldValue: null,
    newValue: null,
    createdAt: localMoment(2026, 11, 10, 12),
    ...changes,
  };
}

function ids(entries: readonly AuditEntry[]): string[] {
  return entries.map((item) => item.id);
}

const log: AuditEntry[] = [
  entry("switch", {
    userId: "adam",
    action: "airline.disabled",
    target: "United",
    oldValue: "on",
    newValue: "off",
    createdAt: localMoment(2026, 11, 12, 23),
  }),
  entry("rule", {
    action: "rule.updated",
    target: "Delta · label Saver",
    oldValue: "0.012 per mile",
    newValue: "0.015 per mile",
    createdAt: localMoment(2026, 11, 11, 0),
  }),
  entry("invite", {
    userId: "gone",
    action: "team.invited",
    target: "mia@example.com",
    newValue: "member",
    createdAt: localMoment(2026, 11, 10, 9),
  }),
];

describe("hasActiveFilters", () => {
  it("is false for the empty filters and for a search made of spaces", () => {
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...NO_FILTERS, search: "   " })).toBe(false);
  });

  it("is true as soon as one filter is in use", () => {
    expect(hasActiveFilters({ ...NO_FILTERS, action: "rule.updated" })).toBe(true);
    expect(hasActiveFilters({ ...NO_FILTERS, userId: "adam" })).toBe(true);
    expect(hasActiveFilters({ ...NO_FILTERS, search: "united" })).toBe(true);
    expect(hasActiveFilters({ ...NO_FILTERS, dateFrom: "2026-11-01" })).toBe(true);
    expect(hasActiveFilters({ ...NO_FILTERS, dateTo: "2026-11-30" })).toBe(true);
  });
});

describe("filterAuditEntries", () => {
  it("keeps everything, in the same order, when no filter is in use", () => {
    expect(ids(filterAuditEntries(log, NO_FILTERS))).toEqual(["switch", "rule", "invite"]);
  });

  it("filters by action", () => {
    expect(ids(filterAuditEntries(log, { ...NO_FILTERS, action: "rule.updated" }))).toEqual([
      "rule",
    ]);
  });

  it("filters by person", () => {
    expect(ids(filterAuditEntries(log, { ...NO_FILTERS, userId: "olivia" }))).toEqual(["rule"]);
  });

  it("searches the target without caring about capitals or spaces around the text", () => {
    expect(ids(filterAuditEntries(log, { ...NO_FILTERS, search: "  UNITED " }))).toEqual([
      "switch",
    ]);
  });

  it("searches the old value and the new value", () => {
    expect(ids(filterAuditEntries(log, { ...NO_FILTERS, search: "0.012" }))).toEqual(["rule"]);
    expect(ids(filterAuditEntries(log, { ...NO_FILTERS, search: "Member" }))).toEqual(["invite"]);
  });

  it("does not match an entry whose values are missing", () => {
    expect(filterAuditEntries([entry("empty")], { ...NO_FILTERS, search: "null" })).toEqual([]);
  });

  it("includes the whole first and last day of a date range", () => {
    const filters = { ...NO_FILTERS, dateFrom: "2026-11-11", dateTo: "2026-11-12" };
    // "rule" happened half an hour after midnight on the 11th, "switch" half
    // an hour before midnight on the 12th: both are still inside the range.
    expect(ids(filterAuditEntries(log, filters))).toEqual(["switch", "rule"]);
  });

  it("accepts a range that is open on one side", () => {
    expect(ids(filterAuditEntries(log, { ...NO_FILTERS, dateFrom: "2026-11-12" }))).toEqual([
      "switch",
    ]);
    expect(ids(filterAuditEntries(log, { ...NO_FILTERS, dateTo: "2026-11-10" }))).toEqual([
      "invite",
    ]);
  });

  it("applies all filters together", () => {
    const filters = { ...NO_FILTERS, userId: "olivia", search: "united" };
    expect(filterAuditEntries(log, filters)).toEqual([]);
  });
});

describe("areas and names", () => {
  it("puts every action in one area", () => {
    expect(auditArea("rule.updated")).toBe("pricing");
    expect(auditArea("airline.disabled")).toBe("airlines");
    expect(auditArea("team.invited")).toBe("team");
    expect(auditArea("settings.updated")).toBe("settings");
    expect(auditArea("options.cleared")).toBe("settings");
  });

  it("filters by area and finds people by name", () => {
    const rule = entry("rule", { action: "rule.updated", userId: "user-dana" });
    const airline = entry("airline", { action: "airline.enabled", target: "United" });
    const names = new Map([["user-dana", "Dana Petrescu"]]);

    expect(filterAuditEntries([rule, airline], { ...NO_FILTERS, area: "pricing" })).toEqual([rule]);
    expect(filterAuditEntries([rule, airline], { ...NO_FILTERS, search: "dana" }, names)).toEqual([
      rule,
    ]);
  });
});

describe("newestFirst", () => {
  it("puts the most recent entry first without changing the list it was given", () => {
    const oldestFirst = [...log].reverse();
    expect(ids(newestFirst(oldestFirst))).toEqual(["switch", "rule", "invite"]);
    expect(ids(oldestFirst)).toEqual(["invite", "rule", "switch"]);
  });
});

describe("peopleInLog", () => {
  const team: User[] = [
    {
      id: "olivia",
      email: "olivia@example.com",
      name: "Olivia",
      role: "owner",
      status: "active",
      createdAt: "2026-01-05T09:00:00.000Z",
    },
    {
      id: "adam",
      email: "adam@example.com",
      name: "Adam",
      role: "admin",
      status: "active",
      createdAt: "2026-01-06T09:00:00.000Z",
    },
    {
      id: "mia",
      email: "mia@example.com",
      name: "Mia",
      role: "member",
      status: "invited",
      createdAt: "2026-11-10T09:00:00.000Z",
    },
  ];

  it("lists each person of the log once, team members by name, former members last", () => {
    const twiceOlivia = [...log, entry("second-change")];
    expect(peopleInLog(twiceOlivia, team)).toEqual([
      { userId: "adam", name: "Adam" },
      { userId: "olivia", name: "Olivia" },
      { userId: "gone", name: null },
    ]);
  });

  it("leaves out team members who never changed anything", () => {
    const userIds = peopleInLog(log, team).map((person) => person.userId);
    expect(userIds).not.toContain("mia");
  });
});
