/**
 * The filtering of the audit log: which entries match what the admin typed
 * and chose above the table, and who can be chosen in the "Person" filter.
 *
 * Plain functions without React, so they can be tested on their own.
 */
import { toIsoDate } from "@/core/format";
import type { AuditAction, AuditEntry, Id, IsoDate, User } from "@/core/types";

/** The areas of the admin panel a change belongs to: the chips above the log. */
export const AUDIT_AREAS = ["pricing", "airlines", "team", "settings"] as const;
export type AuditArea = (typeof AUDIT_AREAS)[number];

/** Which area an action belongs to. */
export function auditArea(action: AuditAction): AuditArea {
  if (action.startsWith("rule.")) return "pricing";
  if (action.startsWith("airline.")) return "airlines";
  if (action.startsWith("team.")) return "team";
  return "settings";
}

/** What the admin chose. `null` and "" mean: this filter is not in use. */
export interface AuditFilters {
  /** The area chip that is chosen, or null for "All". */
  area: AuditArea | null;
  action: AuditAction | null;
  userId: Id | null;
  /** Free text, looked for in the target, the old value and the new value. */
  search: string;
  /** First day to show, as "2026-11-13", or "" for no limit. */
  dateFrom: IsoDate | "";
  /** Last day to show (that whole day is included), or "" for no limit. */
  dateTo: IsoDate | "";
}

export const NO_FILTERS: AuditFilters = {
  area: null,
  action: null,
  userId: null,
  search: "",
  dateFrom: "",
  dateTo: "",
};

/** True when at least one filter narrows the list. */
export function hasActiveFilters(filters: AuditFilters): boolean {
  return (
    filters.area !== null ||
    filters.action !== null ||
    filters.userId !== null ||
    filters.search.trim() !== "" ||
    filters.dateFrom !== "" ||
    filters.dateTo !== ""
  );
}

function containsText(value: string | null, lowerCaseNeedle: string): boolean {
  return value !== null && value.toLowerCase().includes(lowerCaseNeedle);
}

function matchesSearch(
  entry: AuditEntry,
  search: string,
  namesByUserId: ReadonlyMap<Id, string>,
): boolean {
  const needle = search.trim().toLowerCase();
  if (needle === "") return true;
  return (
    containsText(entry.target, needle) ||
    containsText(entry.oldValue, needle) ||
    containsText(entry.newValue, needle) ||
    // "Search changes or people": the name of who made the change counts too.
    containsText(namesByUserId.get(entry.userId) ?? null, needle)
  );
}

function matchesDates(entry: AuditEntry, dateFrom: string, dateTo: string): boolean {
  if (dateFrom === "" && dateTo === "") return true;
  // The filter is about the day on the admin's own calendar, the same day
  // the "When" column prints, so the moment is turned into a LOCAL day.
  // Days written as "2026-11-13" sort correctly as plain text.
  const day = toIsoDate(new Date(entry.createdAt));
  if (dateFrom !== "" && day < dateFrom) return false;
  if (dateTo !== "" && day > dateTo) return false;
  return true;
}

/** The entries that pass every filter in use, in the order they came in. */
export function filterAuditEntries(
  entries: readonly AuditEntry[],
  filters: AuditFilters,
  namesByUserId: ReadonlyMap<Id, string> = new Map(),
): AuditEntry[] {
  return entries.filter((entry) => {
    if (filters.area !== null && auditArea(entry.action) !== filters.area) return false;
    if (filters.action !== null && entry.action !== filters.action) return false;
    if (filters.userId !== null && entry.userId !== filters.userId) return false;
    if (!matchesSearch(entry, filters.search, namesByUserId)) return false;
    return matchesDates(entry, filters.dateFrom, filters.dateTo);
  });
}

/** A copy of the entries with the most recent change first. */
export function newestFirst(entries: readonly AuditEntry[]): AuditEntry[] {
  // Sorting keeps entries with the same time in the order they came in.
  return [...entries].sort(
    (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt),
  );
}

/** Somebody who made a change. The name is null when they have left the team since. */
export interface AuditPerson {
  userId: Id;
  name: string | null;
}

/**
 * Everybody who appears in the log, once each: people still on the team
 * first, sorted by name, then the people who have left.
 */
export function peopleInLog(entries: readonly AuditEntry[], team: readonly User[]): AuditPerson[] {
  const namesById = new Map(team.map((member) => [member.id, member.name]));
  const seen = new Set<Id>();
  const onTeam: { userId: Id; name: string }[] = [];
  const formerMembers: AuditPerson[] = [];

  for (const entry of entries) {
    if (seen.has(entry.userId)) continue;
    seen.add(entry.userId);

    const name = namesById.get(entry.userId);
    if (name === undefined) {
      formerMembers.push({ userId: entry.userId, name: null });
    } else {
      onTeam.push({ userId: entry.userId, name });
    }
  }

  onTeam.sort((first, second) => first.name.localeCompare(second.name));
  return [...onTeam, ...formerMembers];
}
