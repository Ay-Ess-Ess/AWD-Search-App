/**
 * The shape of everything the demo data source keeps: one plain object that
 * is saved to the browser as JSON. A real backend would keep the same things
 * in database tables.
 */
import type {
  Airline,
  AuditEntry,
  ExtensionStatus,
  Id,
  PriceRule,
  SavedOption,
  Search,
  Settings,
  User,
} from "@/core/types";

/**
 * Raise this number whenever the shape of `MockState` or the seed data
 * changes in a way old saved data cannot follow. Saved data with another
 * version is thrown away and replaced by a fresh seed.
 */
export const SCHEMA_VERSION = 1;

export interface MockState {
  schemaVersion: number;
  /** Who is signed in on this browser, or null when nobody is. */
  session: { userId: Id } | null;
  users: User[];
  airlines: Airline[];
  /** Every version of every pricing rule, history included. */
  rules: PriceRule[];
  /** Kept newest first. */
  searches: Search[];
  options: SavedOption[];
  settings: Settings;
  /** Kept newest first. */
  audit: AuditEntry[];
  /** What the demo pretends the browser extension reports (before the version check). */
  extension: ExtensionStatus;
}
