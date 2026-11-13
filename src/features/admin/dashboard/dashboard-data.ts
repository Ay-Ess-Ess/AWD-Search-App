/**
 * Small pure helpers that prepare the lists and the counts shown on the
 * admin dashboard.
 */
import type { Airline, AuditEntry, User } from "@/core/types";

/** How many entries the "Latest changes" card shows. */
export const LATEST_CHANGES_LIMIT = 5;

/** The number of airlines that are switched on. */
export function countAirlinesOn(airlines: readonly Airline[]): number {
  return airlines.filter((airline) => airline.enabled).length;
}

/** The number of people who have accepted their invitation. */
export function countActiveMembers(users: readonly User[]): number {
  return users.filter((user) => user.status === "active").length;
}

/**
 * Airlines that are on first, then the ones that are off. Inside each group
 * the airlines keep the order they came in, so the list does not reshuffle
 * for any other reason than a switch being flipped.
 */
export function airlinesOnFirst(airlines: readonly Airline[]): Airline[] {
  const on = airlines.filter((airline) => airline.enabled);
  const off = airlines.filter((airline) => !airline.enabled);
  return [...on, ...off];
}

/**
 * The newest audit entries, newest first. The entries are sorted here instead
 * of trusting the order they arrive in, so the card stays right whatever the
 * data source returns.
 */
export function latestAuditEntries(entries: readonly AuditEntry[], limit: number): AuditEntry[] {
  return [...entries]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}
