/**
 * Live search in the demo: two pretend United accounts kept in memory and
 * invented results (the same ones the demo reader "reads") after a short
 * wait. The demo never bans an account, and "Sign in" signs in at once.
 */
import {
  canSearchWith,
  DEFAULT_CONCURRENT_SEARCHES,
  DEFAULT_SEARCHES_PER_ACCOUNT,
  hasLiveSearch,
  type AwardAccount,
  type AwardSearchResult,
} from "@/core/award-search";
import { AppError } from "@/core/errors";
import type { Id, LegQuery, Search } from "@/core/types";
import type { LiveSearchPort } from "../ports";
import { simulateCapturedOptions } from "./capture";
import type { MockStore } from "./store";

const DEMO_IDLE_MINUTES = 60;
const MS_PER_MINUTE = 60_000;
/** The demo's ready accounts: a couple per airline with live search. */
const DEMO_ACCOUNTS: readonly { id: Id; label: string; airlineCode: string }[] = [
  { id: "demo-account-united-1", label: "Demo United 1", airlineCode: "united" },
  { id: "demo-account-united-2", label: "Demo United 2", airlineCode: "united" },
  { id: "demo-account-qatar-1", label: "Demo Qatar 1", airlineCode: "qatar" },
];

/** When a window used at `now` would close, given the idle delay in minutes. */
function idleEnd(now: Date, minutes: number): string {
  return new Date(now.getTime() + minutes * MS_PER_MINUTE).toISOString();
}

export interface LiveSearchPortOptions {
  /** How long a search pretends to take, in milliseconds. */
  searchDelayMs: number;
}

function newAccount(
  id: Id,
  label: string,
  createdAt: Date,
  signedIn: boolean,
  airlineCode: string,
  idleMinutes: number,
): AwardAccount {
  return {
    id,
    label,
    airlineCode,
    state: signedIn ? "ready" : "needs_sign_in",
    signInMessage: null,
    bannedReason: null,
    bannedAt: null,
    bannedMessage: null,
    signedInAt: signedIn ? createdAt.toISOString() : null,
    lastSearchAt: null,
    searchesToday: 0,
    windowOpen: signedIn,
    windowClosesAt: signedIn ? idleEnd(createdAt, idleMinutes) : null,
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
  // The window-close delay, in minutes; an admin can change it (demo only).
  let idleMinutes = DEMO_IDLE_MINUTES;
  // How many windows may search at once; an admin can change it (demo only).
  let maxConcurrentSearches = DEFAULT_CONCURRENT_SEARCHES;
  // How many searches one account may run at once (each in its own tab); demo only.
  let maxSearchesPerAccount = DEFAULT_SEARCHES_PER_ACCOUNT;
  // Saved sign-ins, account id → email (the demo keeps no real password).
  const credentials = new Map<Id, string>();

  function accountsAt(now: Date): AwardAccount[] {
    accounts ??= DEMO_ACCOUNTS.map((seed) =>
      newAccount(seed.id, seed.label, now, true, seed.airlineCode, idleMinutes),
    );
    return accounts;
  }

  function withCredentialEmail(account: AwardAccount): AwardAccount {
    return { ...account, credentialEmail: credentials.get(account.id) ?? null };
  }

  function findAccount(list: AwardAccount[], accountId: Id): AwardAccount {
    const account = list.find((candidate) => candidate.id === accountId);
    if (account === undefined) throw new AppError("not_found");
    return account;
  }

  return {
    async searchLeg(airlineCode: string, leg: LegQuery): Promise<AwardSearchResult> {
      const prepared = await store.read("workspace.use", (call) => {
        const airline = call.state.airlines.find((candidate) => candidate.code === airlineCode);
        if (airline === undefined || !airline.enabled) throw new AppError("not_found");
        // Not the accounts themselves: the store hands back copies of what this returns.
        return { airline, user: call.user, now: call.now };
      });
      await wait(options.searchDelayMs);
      if (!hasLiveSearch(prepared.airline.code)) return noAccount();

      // One worker runs every airline, so a search only uses this airline's accounts.
      const usable = accountsAt(prepared.now)
        .filter((account) => account.airlineCode === prepared.airline.code && canSearchWith(account))
        .sort((a, b) => (a.lastSearchAt ?? "").localeCompare(b.lastSearchAt ?? ""));
      const account = usable[0];
      if (account === undefined) return noAccount();

      const searchedAt = prepared.now.toISOString();
      account.lastSearchAt = searchedAt;
      account.searchesToday += 1;
      account.windowOpen = true;
      account.windowClosesAt = idleEnd(prepared.now, idleMinutes);

      // The same flight always "finds" the same options.
      const search: Search = {
        id: `${leg.origin}-${leg.destination}-${leg.date}-${leg.cabin}`,
        userId: prepared.user.id,
        airlineId: prepared.airline.id,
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
          accounts: structuredClone(accountsAt(call.now)).map(withCredentialEmail),
          machineBlock: null,
          idleMinutes,
          maxConcurrentSearches,
          maxSearchesPerAccount,
        },
      })),

    addAccount: (label: string, airlineCode: string) =>
      store.read("accounts.manage", (call) => {
        const trimmed = label.trim();
        if (trimmed === "") throw new AppError("invalid_input");
        const account = newAccount(call.newId(), trimmed, call.now, false, airlineCode, idleMinutes);
        accountsAt(call.now).push(account);
        return withCredentialEmail(account);
      }),

    removeAccount: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const list = accountsAt(call.now);
        findAccount(list, accountId);
        accounts = list.filter((account) => account.id !== accountId);
        credentials.delete(accountId);
      }),

    // The demo has no window to open: the account is signed in at once.
    openSignIn: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        if (account.state === "banned") throw new AppError("conflict");
        account.state = "ready";
        account.signInMessage = null;
        account.signedInAt = call.now.toISOString();
        account.windowOpen = true;
        account.windowClosesAt = idleEnd(call.now, idleMinutes);
      }),

    // The demo never really asks for a code; accept one and sign the account in.
    submitSignInCode: (accountId: Id, code: string) =>
      store.read("accounts.manage", (call) => {
        void code;
        const account = findAccount(accountsAt(call.now), accountId);
        if (account.state === "banned") throw new AppError("conflict");
        account.state = "ready";
        account.signInMessage = null;
        account.signedInAt = call.now.toISOString();
        account.windowOpen = true;
        account.windowClosesAt = idleEnd(call.now, idleMinutes);
      }),

    closeWindow: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        account.windowOpen = false;
        account.windowClosesAt = null;
      }),

    clearBan: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        const account = findAccount(accountsAt(call.now), accountId);
        account.state = "needs_sign_in";
        account.bannedReason = null;
        account.bannedAt = null;
        account.bannedMessage = null;
        account.windowOpen = false;
        account.windowClosesAt = null;
      }),

    setCredentials: (accountId: Id, email: string, password: string) =>
      store.read("accounts.manage", (call) => {
        findAccount(accountsAt(call.now), accountId);
        const trimmed = email.trim();
        if (trimmed === "" || password === "") throw new AppError("invalid_input");
        credentials.set(accountId, trimmed);
      }),

    clearCredentials: (accountId: Id) =>
      store.read("accounts.manage", (call) => {
        findAccount(accountsAt(call.now), accountId);
        credentials.delete(accountId);
      }),

    setIdleMinutes: (minutes: number) =>
      store.read("accounts.manage", () => {
        idleMinutes = minutes;
      }),

    setMaxConcurrentSearches: (max: number) =>
      store.read("accounts.manage", () => {
        maxConcurrentSearches = max;
      }),

    setMaxSearchesPerAccount: (max: number) =>
      store.read("accounts.manage", () => {
        maxSearchesPerAccount = max;
      }),
  };
}
