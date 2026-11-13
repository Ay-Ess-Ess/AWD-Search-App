import { describe, expect, it } from "vitest";
import type { Airline, AuditEntry, User, UserStatus } from "@/core/types";
import {
  airlinesOnFirst,
  countActiveMembers,
  countAirlinesOn,
  latestAuditEntries,
} from "./dashboard-data";

function airline(name: string, enabled: boolean): Airline {
  return {
    id: name,
    code: name,
    name,
    enabled,
    sitePatterns: [],
    connectorMinVersion: "1.0.0",
    lastOkAt: null,
    lastErrorAt: null,
  };
}

function user(name: string, status: UserStatus): User {
  return {
    id: name,
    email: `${name}@example.com`,
    name,
    role: "member",
    status,
    createdAt: "2026-11-01T00:00:00.000Z",
  };
}

function entry(id: string, createdAt: string): AuditEntry {
  return {
    id,
    userId: "user-owner",
    action: "settings.updated",
    target: id,
    oldValue: null,
    newValue: null,
    createdAt,
  };
}

describe("countAirlinesOn", () => {
  it("counts only the airlines that are switched on", () => {
    const airlines = [airline("United", true), airline("American", false), airline("Delta", true)];
    expect(countAirlinesOn(airlines)).toBe(2);
  });

  it("is zero for an empty list", () => {
    expect(countAirlinesOn([])).toBe(0);
  });
});

describe("countActiveMembers", () => {
  it("leaves out people who were invited but have not joined yet", () => {
    const users = [user("ana", "active"), user("ben", "invited"), user("cy", "active")];
    expect(countActiveMembers(users)).toBe(2);
  });
});

describe("airlinesOnFirst", () => {
  it("puts airlines that are on before the ones that are off", () => {
    const airlines = [airline("American", false), airline("United", true)];
    expect(airlinesOnFirst(airlines).map((item) => item.name)).toEqual(["United", "American"]);
  });

  it("keeps the given order inside each group", () => {
    const airlines = [
      airline("American", false),
      airline("United", true),
      airline("Air Canada", false),
      airline("Delta", true),
    ];
    expect(airlinesOnFirst(airlines).map((item) => item.name)).toEqual([
      "United",
      "Delta",
      "American",
      "Air Canada",
    ]);
  });

  it("does not change the list it was given", () => {
    const airlines = [airline("American", false), airline("United", true)];
    airlinesOnFirst(airlines);
    expect(airlines.map((item) => item.name)).toEqual(["American", "United"]);
  });
});

describe("latestAuditEntries", () => {
  const oldest = entry("oldest", "2026-11-01T08:00:00.000Z");
  const middle = entry("middle", "2026-11-05T08:00:00.000Z");
  const newest = entry("newest", "2026-11-12T08:00:00.000Z");

  it("returns the newest entries first, whatever order they arrive in", () => {
    expect(latestAuditEntries([middle, oldest, newest], 5)).toEqual([newest, middle, oldest]);
  });

  it("returns no more than the limit", () => {
    expect(latestAuditEntries([oldest, middle, newest], 2)).toEqual([newest, middle]);
  });

  it("returns an empty list when there are no entries", () => {
    expect(latestAuditEntries([], 5)).toEqual([]);
  });

  it("does not change the list it was given", () => {
    const entries = [oldest, newest];
    latestAuditEntries(entries, 5);
    expect(entries).toEqual([oldest, newest]);
  });
});
