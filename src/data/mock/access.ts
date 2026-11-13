/**
 * Who is signed in and what they may do. Every request to the demo data
 * source passes through these checks, exactly as every API request will.
 */
import { AppError } from "@/core/errors";
import { can, type Permission } from "@/core/permissions";
import type { User } from "@/core/types";
import type { MockState } from "./state";

/**
 * The signed-in user, or null. A session whose user was removed from the
 * team (or is not active) counts as signed out.
 */
export function signedInUser(state: MockState): User | null {
  const session = state.session;
  if (session === null) return null;
  const user = state.users.find((candidate) => candidate.id === session.userId);
  if (user === undefined || user.status !== "active") return null;
  return user;
}

/** The signed-in user. Rejects with "unauthenticated" when nobody is signed in. */
export function requireUser(state: MockState): User {
  const user = signedInUser(state);
  if (user === null) throw new AppError("unauthenticated");
  return user;
}

/** Rejects with "forbidden" when the user's role does not include the permission. */
export function requirePermission(user: User, permission: Permission): void {
  if (!can(user.role, permission)) throw new AppError("forbidden");
}
