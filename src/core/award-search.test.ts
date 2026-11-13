import { describe, expect, it } from "vitest";
import {
  bannedAccounts,
  canSearchWith,
  hasLiveSearch,
  memberHint,
  type AwardAccount,
} from "./award-search";

function account(overrides: Partial<AwardAccount>): AwardAccount {
  return {
    id: "a",
    label: "Test account",
    memberHint: "••••1234",
    state: "ready",
    signInMessage: null,
    bannedReason: null,
    bannedAt: null,
    bannedMessage: null,
    signedInAt: null,
    lastSearchAt: null,
    searchesToday: 0,
    createdAt: "2026-11-13T08:00:00.000Z",
    ...overrides,
  };
}

describe("memberHint", () => {
  it("shows only the end of a member number and the domain of an email", () => {
    expect(memberHint("AB123456")).toBe("••••3456");
    expect(memberHint(" sam@example.com ")).toBe("s•••@example.com");
  });
});

describe("canSearchWith", () => {
  it("uses only ready accounts under the daily limit", () => {
    expect(canSearchWith(account({}), 60)).toBe(true);
    expect(canSearchWith(account({ searchesToday: 60 }), 60)).toBe(false);
    for (const state of ["signing_in", "needs_code", "needs_password", "banned"] as const) {
      expect(canSearchWith(account({ state }), 60)).toBe(false);
    }
  });
});

describe("bannedAccounts and hasLiveSearch", () => {
  it("lists the banned accounts and knows which airlines search live", () => {
    const status = {
      accounts: [account({ id: "a" }), account({ id: "b", state: "banned" })],
      machineBlock: null,
      dailyLimit: 60,
    };
    expect(bannedAccounts(status).map((entry) => entry.id)).toEqual(["b"]);
    expect(hasLiveSearch("united")).toBe(true);
    expect(hasLiveSearch("delta")).toBe(false);
  });
});
