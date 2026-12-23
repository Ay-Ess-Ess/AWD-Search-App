import { describe, expect, it } from "vitest";
import {
  accountsAwaitingCode,
  bannedAccounts,
  canSearchWith,
  hasLiveSearch,
  type AwardAccount,
} from "./award-search";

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
    windowOpen: false,
    windowClosesAt: null,
    createdAt: "2026-11-13T08:00:00.000Z",
    ...overrides,
  };
}

describe("canSearchWith", () => {
  it("uses only signed-in accounts", () => {
    expect(canSearchWith(account({}))).toBe(true);
    for (const state of ["needs_sign_in", "signing_in", "awaiting_code", "banned"] as const) {
      expect(canSearchWith(account({ state }))).toBe(false);
    }
  });
});

describe("bannedAccounts and hasLiveSearch", () => {
  it("lists the banned accounts and knows which airlines search live", () => {
    const status = {
      accounts: [account({ id: "a" }), account({ id: "b", state: "banned" })],
      machineBlock: null,
      idleMinutes: 120,
      maxConcurrentSearches: 10,
      maxSearchesPerAccount: 2,
    };
    expect(bannedAccounts(status).map((entry) => entry.id)).toEqual(["b"]);
    expect(hasLiveSearch("united")).toBe(true);
    expect(hasLiveSearch("delta")).toBe(false);
  });
});

describe("accountsAwaitingCode", () => {
  it("lists only the accounts waiting for United's one-time code", () => {
    const status = {
      accounts: [
        account({ id: "a" }),
        account({ id: "b", state: "awaiting_code" }),
        account({ id: "c", state: "banned" }),
        account({ id: "d", state: "awaiting_code" }),
      ],
      machineBlock: null,
      idleMinutes: 120,
      maxConcurrentSearches: 10,
      maxSearchesPerAccount: 2,
    };
    expect(accountsAwaitingCode(status).map((entry) => entry.id)).toEqual(["b", "d"]);
  });

  it("is empty when no account is on the code screen", () => {
    const status = {
      accounts: [account({ id: "a" }), account({ id: "b", state: "banned" })],
      machineBlock: null,
      idleMinutes: 120,
      maxConcurrentSearches: 10,
      maxSearchesPerAccount: 2,
    };
    expect(accountsAwaitingCode(status)).toEqual([]);
  });
});
