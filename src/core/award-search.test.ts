import { describe, expect, it } from "vitest";
import { bannedAccounts, canSearchWith, hasLiveSearch, type AwardAccount } from "./award-search";

function account(overrides: Partial<AwardAccount>): AwardAccount {
  return {
    id: "a",
    label: "Test account",
    airlineCode: "united",
    state: "ready",
    signInMessage: null,
    bannedReason: null,
    bannedAt: null,
    bannedMessage: null,
    signedInAt: null,
    lastSearchAt: null,
    searchesToday: 0,
    windowClosesAt: null,
    createdAt: "2026-11-13T08:00:00.000Z",
    ...overrides,
  };
}

describe("canSearchWith", () => {
  it("uses only signed-in accounts under the daily limit", () => {
    expect(canSearchWith(account({}), 60)).toBe(true);
    expect(canSearchWith(account({ searchesToday: 60 }), 60)).toBe(false);
    for (const state of ["needs_sign_in", "signing_in", "banned"] as const) {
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
      idleMinutes: 120,
    };
    expect(bannedAccounts(status).map((entry) => entry.id)).toEqual(["b"]);
    expect(hasLiveSearch("united")).toBe(true);
    expect(hasLiveSearch("delta")).toBe(false);
  });
});
