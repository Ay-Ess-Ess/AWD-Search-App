import type { AwardAccount, AwardSearchResult, LiveSearchStatus } from "@/core/award-search";
import type {
  Airline,
  AuditEntry,
  DashboardStats,
  Id,
  LegQuery,
  PriceRule,
  PriceRuleDraft,
  Role,
  SavedOption,
  Search,
  SearchQuery,
  Session,
  Settings,
  User,
} from "@/core/types";

/**
 * The contract between the screens and wherever the data lives.
 *
 * Today `src/data/mock` implements it in the browser with demo data.
 * Later an HTTP implementation will call the API routes (Supabase behind
 * them). Screens only ever talk to this interface, through the hooks in
 * `src/data/hooks.ts`, so that switch does not touch any screen.
 *
 * Rules for every method:
 *  - it is async and rejects with an `AppError` (see `src/core/errors.ts`);
 *  - it never takes the acting user or their role as an argument: the data
 *    source knows who is signed in and checks permissions itself;
 *  - changes made by admins write their own audit-log entry.
 */
export interface DataSource {
  auth: AuthPort;
  airlines: AirlinesPort;
  rules: PriceRulesPort;
  searches: SearchesPort;
  options: OptionsPort;
  settings: SettingsPort;
  team: TeamPort;
  audit: AuditPort;
  dashboard: DashboardPort;
  liveSearch: LiveSearchPort;
  /** Only the demo data source has this. */
  demo?: DemoPort;
}

export interface AuthPort {
  getSession(): Promise<Session | null>;
  /** Rejects with "invalid_credentials" when the email or password is wrong. */
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  /**
   * Gives the signed-in person a new password (see `newPasswordSchema`).
   * Rejects with "invalid_input" when it does not follow the rules.
   */
  changePassword(newPassword: string): Promise<void>;
}

export interface AirlinesPort {
  list(): Promise<Airline[]>;
  setEnabled(airlineId: Id, enabled: boolean): Promise<Airline>;
}

export interface PriceRulesPort {
  /** Every version of every rule, history included. */
  list(): Promise<PriceRule[]>;
  /** Rejects with "conflict" when the airline already has a rule for the same target. */
  create(draft: PriceRuleDraft): Promise<PriceRule>;
  /** Saves an edit as a new version of the rule. */
  revise(lineageId: Id, draft: PriceRuleDraft): Promise<PriceRule>;
  remove(lineageId: Id): Promise<void>;
  /** Undoes the latest change to the rule. */
  undo(lineageId: Id): Promise<void>;
}

export interface SearchesPort {
  /**
   * The searches that are still kept, newest first: every team member's for
   * people with "history.view" (admins), only their own for everybody else.
   */
  list(): Promise<Search[]>;
  /** Records that the signed-in user started a search on an airline's site. */
  create(input: SearchQuery & { airlineId: Id }): Promise<Search>;
}

export interface OptionsPort {
  /**
   * Every saved option that is still kept. Cash prices are NOT part of the
   * data: the board calculates them from the pricing rules when it renders.
   */
  list(): Promise<SavedOption[]>;
  clearAll(): Promise<{ deleted: number }>;
}

export interface SettingsPort {
  get(): Promise<Settings>;
  update(changes: Partial<Settings>): Promise<Settings>;
}

export interface InviteInput {
  email: string;
  name: string;
  role: Role;
}

/**
 * A password the admin passes on to a person: there is no email sending, so
 * a new or reset account gets a starting password the admin hands over, and
 * the person changes it after signing in. Null on demo data (no passwords).
 */
export interface StartingPassword {
  startingPassword: string | null;
}

export interface InviteResult extends StartingPassword {
  user: User;
}

export interface TeamPort {
  list(): Promise<User[]>;
  /** Rejects with "conflict" when the email is already on the team. */
  invite(input: InviteInput): Promise<InviteResult>;
  setRole(userId: Id, role: Role): Promise<User>;
  remove(userId: Id): Promise<void>;
  /** Replaces the person's password with a new starting password. */
  resetPassword(userId: Id): Promise<StartingPassword>;
}

export interface AuditPort {
  /** Newest first. */
  list(): Promise<AuditEntry[]>;
}

export interface DashboardPort {
  getStats(): Promise<DashboardStats>;
}

/**
 * Live award search: the search worker on a home computer keeps one real
 * browser window per airline account (a person signs in to it by hand once)
 * and runs the airline's own award search there.
 */
export interface LiveSearchPort {
  /**
   * Searches one flight on the airline's own site. `airlineCode` is the
   * airline's `code` (e.g. "united", "qatar"); the worker runs every airline and
   * picks an account of that airline. Whatever the airline does (a ban, a
   * sign-out, a refusal) comes back as `{ ok: false, reason }`; the promise only
   * rejects for permission problems.
   */
  searchLeg(airlineCode: string, leg: LegQuery): Promise<AwardSearchResult>;
  /** The accounts and the worker's state. Needs "accounts.manage". */
  getStatus(): Promise<LiveSearchStatus>;
  /**
   * Adds an account by name, for the airline with `airlineCode`, and returns it
   * (with its new id), so the caller can save a sign-in for it and start signing
   * in right away.
   */
  addAccount(label: string, airlineCode: string): Promise<AwardAccount>;
  /** Removes the account and its browser profile (the airline session). */
  removeAccount(accountId: Id): Promise<void>;
  /**
   * Starts signing the account in: its window opens on the worker computer and
   * the worker types the saved sign-in (or a person signs in by hand when none
   * is saved). The account's state then moves on by itself — watch it with
   * `getStatus`. When it reaches "awaiting_code", send the code with
   * `submitSignInCode`.
   */
  openSignIn(accountId: Id): Promise<void>;
  /**
   * Hands the worker the one-time code United asked for during a sign-in (the
   * account is in the "awaiting_code" state). Rejects with "conflict" when the
   * account is no longer waiting for a code.
   */
  submitSignInCode(accountId: Id, code: string): Promise<void>;
  /** Closes the account's window now; it stays signed in for the next search. */
  closeWindow(accountId: Id): Promise<void>;
  /** An admin checked a banned account; it needs a new sign-in before it searches again. */
  clearBan(accountId: Id): Promise<void>;
  /**
   * Saves (or replaces) the United email and password the worker signs in with,
   * so it signs in by itself. The password is encrypted on the server and never
   * read back to the browser. Needs "accounts.manage".
   */
  setCredentials(accountId: Id, email: string, password: string): Promise<void>;
  /** Forgets the saved sign-in; the account then needs a hand sign-in again. */
  clearCredentials(accountId: Id): Promise<void>;
  /**
   * Sets how long an account's browser window stays open without a search before
   * the worker closes it, in minutes (1–1440). Needs "accounts.manage".
   */
  setIdleMinutes(minutes: number): Promise<void>;
  /**
   * Sets how many account windows may run a search at the same time
   * (MIN_CONCURRENT_SEARCHES–MAX_CONCURRENT_SEARCHES). One window still runs one
   * search at a time, so the real limit is the smaller of this and the number of
   * ready accounts. Needs "accounts.manage".
   */
  setMaxConcurrentSearches(max: number): Promise<void>;
  /**
   * Sets how many searches ONE account may run at the same time, each in its own
   * tab of that account's window (MIN_SEARCHES_PER_ACCOUNT–MAX_SEARCHES_PER_ACCOUNT).
   * Above 1 lets a round trip search both legs together on one account. Needs
   * "accounts.manage".
   */
  setMaxSearchesPerAccount(max: number): Promise<void>;
}

/** Controls that exist only to explore the product with demo data. */
export interface DemoPort {
  /** Throws away every change and loads the starting demo data again. */
  reset(): Promise<void>;
  /**
   * There is no sign-in page for now: when nobody is signed in, the demo
   * signs in its first active owner. Returns null when the team has none.
   */
  startSession(): Promise<Session | null>;
  /** Pretends a results page was read for this search and saved its options to the board. */
  simulateCapture(searchId: Id): Promise<{ saved: number }>;
}
