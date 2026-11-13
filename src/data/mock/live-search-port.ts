/**
 * Live search in the demo: two pretend United accounts kept in memory and
 * invented results (the same ones the demo extension "reads") after a short
 * wait. The demo never bans an account, and "Sign in" signs in at once.
 */
import {
  canSearchWith,
  hasLiveSearch,
  type AwardAccount,
  type AwardSearchResult,
} from "@/core/award-search";
import { AppError } from "@/core/errors";
import type { Id, LegQuery, Search } from "@/core/types";
import type { LiveSearchPort } from "../ports";
import { simulateCapturedOptions } from "./capture";
import type { MockStore } from "./store";

const DEMO_DAILY_LIMIT = 60;
const DEMO_IDLE_MINUTES = 120;
const MS_PER_MINUTE = 60_000;
const DEMO_LABELS = ["Demo account 1", "Demo account 2"];

/** When a window used at `now` would close. */
function idleEnd(now: Date): string {
  return new Date(now.getTime() + DEMO_IDLE_MINUTES * MS_PER_MINUTE).toISOString();
}

export interface LiveSearchPortOptions {
  /** How long a search pretends to take, in milliseconds. */
  searchDelayMs: number;
}

function newAccount(id: Id, label: string, createdAt: Date, signedIn: boolean): AwardAccount {
  return {
    id,
    label,
    state: signedIn ? "ready" : "needs_sign_in",
    signInMessage: null,
    bannedReason: null,
    bannedAt: null,
    bannedMessage: null,
    signedInAt: signedIn ? createdAt.toISOString() : null,
    lastSearchAt: null,
    searchesToday: 0,
    windowClosesAt: signedIn ? idleEnd(createdAt) : null,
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
    accounts ??= DEMO_LABELS.map((label, index) =>
      newAccount(`demo-account-${index + 1}`, label, now, true),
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
      account.windowClosesAt = idleEnd(prepared.now);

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
          idleMinutes: DEMO_IDLE_MINUTES,
        },
      })),

    addAccount: (label: string) =>
      store.read("accounts.manage", (call) => {
        const trimmed = label.trim();
        if (trimmed === "") throw new AppError("invalid_input");
        accountsAt(call.now).push(newAccount(call.newId(), trimmed, call.now, false));
      }),

    removeAccount: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const list = accountsAt(call.now);
        findAccount(list, accountId);
        accounts = list.filter((account) => account.id !== accountId);
      }),

    // The demo has no window to open: the account is signed in at once.
    openSignIn: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        if (account.state === "banned") throw new AppError("conflict");
        account.state = "ready";
        account.signInMessage = null;
        account.signedInAt = call.now.toISOString();
        account.windowClosesAt = idleEnd(call.now);
      }),

    closeWindow: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        findAccount(accountsAt(call.now), accountId).windowClosesAt = null;
      }),

    clearBan: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        account.state = "needs_sign_in";
        account.bannedReason = null;
        account.bannedAt = null;
        account.bannedMessage = null;
      }),
  };
}
