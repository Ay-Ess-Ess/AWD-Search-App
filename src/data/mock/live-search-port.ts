/**
 * Live search in the demo: two pretend United accounts kept in memory and
 * invented results (the same ones the demo extension "reads") after a short
 * wait. The demo never bans an account and never asks for a code, and it
 * does not keep the passwords typed into it.
 */
import {
  canSearchWith,
  hasLiveSearch,
  memberHint,
  type AwardAccount,
  type AwardAccountInput,
  type AwardSearchResult,
} from "@/core/award-search";
import { AppError } from "@/core/errors";
import type { Id, LegQuery, Search } from "@/core/types";
import type { LiveSearchPort } from "../ports";
import { simulateCapturedOptions } from "./capture";
import type { MockStore } from "./store";

const DEMO_DAILY_LIMIT = 60;
const DEMO_ACCOUNTS = [
  { label: "Demo account 1", memberId: "DEMO001234" },
  { label: "Demo account 2", memberId: "DEMO005678" },
];

export interface LiveSearchPortOptions {
  /** How long a search pretends to take, in milliseconds. */
  searchDelayMs: number;
}

function newAccount(id: Id, label: string, memberId: string, createdAt: Date): AwardAccount {
  return {
    id,
    label,
    memberHint: memberHint(memberId),
    state: "ready",
    signInMessage: null,
    bannedReason: null,
    bannedAt: null,
    bannedMessage: null,
    signedInAt: createdAt.toISOString(),
    lastSearchAt: null,
    searchesToday: 0,
    createdAt: createdAt.toISOString(),
  };
}

function wait(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

function noAccount(): AwardSearchResult {
  return { ok: false, reason: "no_account", accountId: null, accountLabel: null, detail: null };
}

export function createLiveSearchPort(
  store: MockStore,
  options: LiveSearchPortOptions,
): LiveSearchPort {
  // Created on first use, with the store's clock.
  let accounts: AwardAccount[] | null = null;

  function accountsAt(now: Date): AwardAccount[] {
    accounts ??= DEMO_ACCOUNTS.map((demo, index) =>
      newAccount(`demo-account-${index + 1}`, demo.label, demo.memberId, now),
    );
    return accounts;
  }

  function findAccount(list: AwardAccount[], accountId: Id): AwardAccount {
    const account = list.find((candidate) => candidate.id === accountId);
    if (account === undefined) throw new AppError("not_found");
    return account;
  }

  return {
    async searchLeg(airlineId: Id, leg: LegQuery): Promise<AwardSearchResult> {
      const prepared = await store.read("workspace.use", (call) => {
        const airline = call.state.airlines.find((candidate) => candidate.id === airlineId);
        if (airline === undefined || !airline.enabled) throw new AppError("not_found");
        // Not the accounts themselves: the store hands back copies of what this returns.
        return { airline, user: call.user, now: call.now };
      });
      await wait(options.searchDelayMs);
      if (!hasLiveSearch(prepared.airline.code)) return noAccount();

      const usable = accountsAt(prepared.now)
        .filter((account) => canSearchWith(account, DEMO_DAILY_LIMIT))
        .sort((a, b) => (a.lastSearchAt ?? "").localeCompare(b.lastSearchAt ?? ""));
      const account = usable[0];
      if (account === undefined) return noAccount();

      const searchedAt = prepared.now.toISOString();
      account.lastSearchAt = searchedAt;
      account.searchesToday += 1;

      // The same flight always "finds" the same options.
      const search: Search = {
        id: `${leg.origin}-${leg.destination}-${leg.date}-${leg.cabin}`,
        userId: prepared.user.id,
        airlineId,
        createdAt: searchedAt,
        tripType: "one_way",
        legs: [
          { origin: leg.origin, destination: leg.destination, date: leg.date, cabin: leg.cabin },
        ],
        passengers: leg.passengers,
      };
      return {
        ok: true,
        accountId: account.id,
        accountLabel: account.label,
        options: simulateCapturedOptions(search, prepared.airline.code),
        searchedAt,
      };
    },

    getStatus: () =>
      store.read("accounts.manage", (call) => ({
        online: true as const,
        worker: {
          accounts: structuredClone(accountsAt(call.now)),
          machineBlock: null,
          dailyLimit: DEMO_DAILY_LIMIT,
        },
      })),

    addAccount: (input: AwardAccountInput) =>
      store.read("accounts.manage", (call) => {
        const label = input.label.trim();
        if (label === "" || input.memberId.trim() === "" || input.password === "") {
          throw new AppError("invalid_input");
        }
        accountsAt(call.now).push(newAccount(call.newId(), label, input.memberId, call.now));
      }),

    changePassword: (accountId: Id, input: AwardAccountInput) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        if (input.label.trim() === "" || input.password === "") {
          throw new AppError("invalid_input");
        }
        account.label = input.label.trim();
        account.memberHint = memberHint(input.memberId);
        account.signInMessage = null;
        if (account.state !== "banned") account.state = "ready";
      }),

    removeAccount: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const list = accountsAt(call.now);
        findAccount(list, accountId);
        accounts = list.filter((account) => account.id !== accountId);
      }),

    // The demo has no United to sign in to: the account is ready at once.
    signInNow: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        if (account.state === "banned") throw new AppError("conflict");
        account.state = "ready";
        account.signInMessage = null;
        account.signedInAt = call.now.toISOString();
      }),

    submitCode: (accountId: Id, code: string) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        if (account.state !== "needs_code") throw new AppError("conflict");
        if (code.trim() === "") throw new AppError("invalid_input");
        account.state = "ready";
        account.signInMessage = null;
      }),

    clearBan: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        account.state = "ready";
        account.bannedReason = null;
        account.bannedAt = null;
        account.bannedMessage = null;
      }),
  };
}
