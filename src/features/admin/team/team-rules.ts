/**
 * Who may do what to whom on the Team page.
 *
 * These are the same rules the data source applies (`src/data/mock/team-port.ts`).
 * The page uses them to switch off a button BEFORE somebody clicks into an
 * error, and to say why it is switched off. The data source still checks
 * every request itself.
 */
import type { Id, User } from "@/core/types";

/** Why an action is not available. Each value is a key of `adminTeam.reasons`. */
export type BlockReason = "self" | "owner" | "ownerOnly";

/** The signed-in person, reduced to what the rules need. */
export interface TeamViewer {
  id: Id;
  /** True for people with the "team.manage_roles" permission (owners). */
  mayManageRoles: boolean;
}

/** Only people who manage roles change a role, and never their own. */
export function canChangeRoleOf(viewer: TeamViewer, member: User): boolean {
  return viewer.mayManageRoles && member.id !== viewer.id;
}

/** Null when the viewer may send this person a password reset link. */
export function whyCannotResetPassword(viewer: TeamViewer, member: User): BlockReason | null {
  // People change their own password from their account, not from the admin panel.
  if (member.id === viewer.id) return "self";
  return null;
}

/** Null when the viewer may remove this person from the team. */
export function whyCannotRemove(viewer: TeamViewer, member: User): BlockReason | null {
  if (member.id === viewer.id) return "self";
  // An owner first has to be given another role (by an owner) before leaving the team.
  if (member.role === "owner") return "owner";
  // Removing an admin is reserved for the people who can also appoint admins.
  if (member.role === "admin" && !viewer.mayManageRoles) return "ownerOnly";
  return null;
}
