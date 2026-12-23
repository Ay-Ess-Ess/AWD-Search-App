"use client";

/**
 * React hooks for reading and changing data.
 *
 * Screens never call the data source directly: they use these hooks. Each
 * read hook returns TanStack Query's result ({ data, isPending, error }), and
 * each change hook returns a mutation ({ mutate, mutateAsync, isPending }).
 * After a change, the lists that depend on it are reloaded automatically.
 */

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { LiveSearchStatus } from "@/core/award-search";
import type { Id, LegQuery, PriceRuleDraft, Role, SearchQuery, Settings } from "@/core/types";
import { getDataSource } from "@/data";
import type { InviteInput } from "@/data/ports";

/** One cache key per list. A change names the lists it makes out of date. */
export const queryKeys = {
  airlines: ["airlines"],
  rules: ["rules"],
  searches: ["searches"],
  options: ["options"],
  settings: ["settings"],
  team: ["team"],
  audit: ["audit"],
  dashboard: ["dashboard"],
  liveSearch: ["live-search"],
} as const;

type ListName = keyof typeof queryKeys;

function reload(client: QueryClient, lists: readonly ListName[]): Promise<unknown> {
  return Promise.all(lists.map((name) => client.invalidateQueries({ queryKey: queryKeys[name] })));
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export function useAirlines() {
  return useQuery({ queryKey: queryKeys.airlines, queryFn: () => getDataSource().airlines.list() });
}

/** Every version of every pricing rule, history included. */
export function usePriceRules() {
  return useQuery({ queryKey: queryKeys.rules, queryFn: () => getDataSource().rules.list() });
}

export function useSearches() {
  return useQuery({ queryKey: queryKeys.searches, queryFn: () => getDataSource().searches.list() });
}

export function useSettings() {
  return useQuery({ queryKey: queryKeys.settings, queryFn: () => getDataSource().settings.get() });
}

export function useTeam() {
  return useQuery({ queryKey: queryKeys.team, queryFn: () => getDataSource().team.list() });
}

export function useAuditLog() {
  return useQuery({ queryKey: queryKeys.audit, queryFn: () => getDataSource().audit.list() });
}

export function useDashboardStats() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => getDataSource().dashboard.getStats(),
  });
}

// ---------------------------------------------------------------------------
// Changing
// ---------------------------------------------------------------------------

export function useSetAirlineEnabled() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { airlineId: Id; enabled: boolean }) =>
      getDataSource().airlines.setEnabled(input.airlineId, input.enabled),
    onSuccess: () => reload(client, ["airlines", "audit"]),
  });
}

export function useCreateRule() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (draft: PriceRuleDraft) => getDataSource().rules.create(draft),
    onSuccess: () => reload(client, ["rules", "audit"]),
  });
}

export function useReviseRule() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { lineageId: Id; draft: PriceRuleDraft }) =>
      getDataSource().rules.revise(input.lineageId, input.draft),
    onSuccess: () => reload(client, ["rules", "audit"]),
  });
}

export function useRemoveRule() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (lineageId: Id) => getDataSource().rules.remove(lineageId),
    onSuccess: () => reload(client, ["rules", "audit"]),
  });
}

export function useUndoRuleChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (lineageId: Id) => getDataSource().rules.undo(lineageId),
    onSuccess: () => reload(client, ["rules", "audit"]),
  });
}

/** Records that the signed-in user opened an airline's award search. */
export function useCreateSearch() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SearchQuery & { airlineId: Id }) => getDataSource().searches.create(input),
    onSuccess: () => reload(client, ["searches", "dashboard"]),
  });
}

export function useUpdateSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<Settings>) => getDataSource().settings.update(changes),
    onSuccess: () => reload(client, ["settings", "audit"]),
  });
}

/** Gives the signed-in person a new password of their own choosing. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (newPassword: string) => getDataSource().auth.changePassword(newPassword),
  });
}

export function useInviteUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: InviteInput) => getDataSource().team.invite(input),
    onSuccess: () => reload(client, ["team", "audit"]),
  });
}

export function useSetUserRole() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { userId: Id; role: Role }) =>
      getDataSource().team.setRole(input.userId, input.role),
    onSuccess: () => reload(client, ["team", "audit"]),
  });
}

export function useRemoveUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (userId: Id) => getDataSource().team.remove(userId),
    onSuccess: () => reload(client, ["team", "audit"]),
  });
}

export function useResetPassword() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (userId: Id) => getDataSource().team.resetPassword(userId),
    onSuccess: () => reload(client, ["audit"]),
  });
}

// ---------------------------------------------------------------------------
// Live search
// ---------------------------------------------------------------------------

/** How often the accounts list reloads: quickly while a window waits for someone to sign in. */
const SIGNING_IN_REFRESH_MS = 3_000;
const ACCOUNTS_REFRESH_MS = 15_000;

function isSigningIn(status: LiveSearchStatus | undefined): boolean {
  return (
    status?.online === true &&
    status.worker.accounts.some(
      (account) => account.state === "signing_in" || account.state === "awaiting_code",
    )
  );
}

/** The airline accounts the live search uses (admins only). */
export function useLiveSearchStatus(enabled = true) {
  return useQuery({
    queryKey: queryKeys.liveSearch,
    queryFn: () => getDataSource().liveSearch.getStatus(),
    enabled,
    refetchInterval: (query) =>
      isSigningIn(query.state.data) ? SIGNING_IN_REFRESH_MS : ACCOUNTS_REFRESH_MS,
  });
}

/** Searches one flight live on the airline's own site. */
export function useSearchFlight() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { airlineCode: string; leg: LegQuery }) =>
      getDataSource().liveSearch.searchLeg(input.airlineCode, input.leg),
    onSettled: () => reload(client, ["liveSearch"]),
  });
}

export function useAddAwardAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { label: string; airlineCode: string }) =>
      getDataSource().liveSearch.addAccount(input.label, input.airlineCode),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

export function useRemoveAwardAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (accountId: Id) => getDataSource().liveSearch.removeAccount(accountId),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

/** Starts signing the account in (the worker types the saved sign-in, or a person does). */
export function useOpenAccountSignIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (accountId: Id) => getDataSource().liveSearch.openSignIn(accountId),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

/** Hands the worker the one-time code United asked for during a sign-in. */
export function useSubmitSignInCode() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { accountId: Id; code: string }) =>
      getDataSource().liveSearch.submitSignInCode(input.accountId, input.code),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

export function useCloseAccountWindow() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (accountId: Id) => getDataSource().liveSearch.closeWindow(accountId),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

export function useClearAccountBan() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (accountId: Id) => getDataSource().liveSearch.clearBan(accountId),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

/** Saves the United email and password the worker signs the account in with. */
export function useSetAccountCredentials() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { accountId: Id; email: string; password: string }) =>
      getDataSource().liveSearch.setCredentials(input.accountId, input.email, input.password),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

/** Forgets the saved sign-in for an account. */
export function useClearAccountCredentials() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (accountId: Id) => getDataSource().liveSearch.clearCredentials(accountId),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

/** Sets how long an idle browser window stays open before the worker closes it. */
export function useSetIdleMinutes() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (minutes: number) => getDataSource().liveSearch.setIdleMinutes(minutes),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

/** Sets how many account windows may run a search at the same time. */
export function useSetMaxConcurrentSearches() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (max: number) => getDataSource().liveSearch.setMaxConcurrentSearches(max),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

/** Sets how many searches one account may run at once (each in its own tab). */
export function useSetMaxSearchesPerAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (max: number) => getDataSource().liveSearch.setMaxSearchesPerAccount(max),
    onSuccess: () => reload(client, ["liveSearch"]),
  });
}

// ---------------------------------------------------------------------------
// Demo only
// ---------------------------------------------------------------------------

function demoPort() {
  const demo = getDataSource().demo;
  if (demo === undefined) throw new Error("Demo controls only exist on the demo data source.");
  return demo;
}

export function useDemoReset() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => demoPort().reset(),
    onSuccess: () => client.invalidateQueries(),
  });
}
