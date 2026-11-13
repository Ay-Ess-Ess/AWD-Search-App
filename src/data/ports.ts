import type { AwardAccountInput, AwardSearchResult, LiveSearchStatus } from "@/core/award-search";
import type {
  Airline,
  AuditEntry,
  DashboardStats,
  ExtensionState,
  ExtensionStatus,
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
  extension: ExtensionPort;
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

export interface ExtensionPort {
  getStatus(): Promise<ExtensionStatus>;
}

export interface DashboardPort {
  getStats(): Promise<DashboardStats>;
}

/**
 * Live award search: the search worker runs the airline's own award search
 * in a real browser, signed in to one of the team's airline accounts.
 */
export interface LiveSearchPort {
  /**
   * Searches one flight on the airline's own site. Whatever the airline does
   * (a ban, a sign-out, a refusal) comes back as `{ ok: false, reason }`;
   * the promise only rejects for permission problems.
   */
  searchLeg(airlineId: Id, leg: LegQuery): Promise<AwardSearchResult>;
  /** The accounts and the worker's state. Needs "accounts.manage". */
  getStatus(): Promise<LiveSearchStatus>;
  /** Adds an account; the worker then signs in to check it. The password is never returned. */
  addAccount(input: AwardAccountInput): Promise<void>;
  /** New name, number and password; the worker then signs in again to check them. */
  changePassword(accountId: Id, input: AwardAccountInput): Promise<void>;
  /** Removes the account, its saved password and its browser session. */
  removeAccount(accountId: Id): Promise<void>;
  /** Signs in now (or checks the existing session) on a sample flight. */
  signInNow(accountId: Id): Promise<void>;
  /** The verification code the airline sent while signing in. */
  submitCode(accountId: Id, code: string): Promise<void>;
  /** An admin checked a banned account; it may search again. */
  clearBan(accountId: Id): Promise<void>;
}

/** Controls that exist only to explore the product with demo data. */
export interface DemoPort {
  /** Throws away every change and loads the starting demo data again. */
  reset(): Promise<void>;
  /** Pretends the extension is in the given state. */
  setExtensionState(state: ExtensionState): Promise<void>;
  /**
   * There is no sign-in page for now: when nobody is signed in, the demo
   * signs in its first active owner. Returns null when the team has none.
   */
  startSession(): Promise<Session | null>;
  /** Pretends the extension read a results page for this search and saved its options. */
  simulateCapture(searchId: Id): Promise<{ saved: number }>;
}
