import type { Role } from "./types";

/**
 * What each role may do. The website uses this to show or hide controls; the
 * API must use the SAME function to allow or refuse the request, because a
 * hidden button is not protection.
 */
export const PERMISSIONS = [
  /** Run searches and see one's own recent searches. */
  "workspace.use",
  /** Open the admin panel. */
  "admin.view",
  /** See the searches of every team member (the full search history). */
  "history.view",
  "airlines.manage",
  "pricing.manage",
  /** Results settings: saving, retention, clear all. */
  "results.manage",
  /** Invite members, remove members, reset passwords. */
  "team.manage",
  /** Change roles and remove admins. Owners only. */
  "team.manage_roles",
  /** Extension page and content texts. */
  "content.manage",
  "audit.view",
  /** Add the team's airline accounts for live search, sign them in, clear bans. */
  "accounts.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const MEMBER: readonly Permission[] = ["workspace.use"];

const ADMIN: readonly Permission[] = [
  ...MEMBER,
  "admin.view",
  "history.view",
  "airlines.manage",
  "pricing.manage",
  "results.manage",
  "team.manage",
  "content.manage",
  "audit.view",
  "accounts.manage",
];

const OWNER: readonly Permission[] = [...ADMIN, "team.manage_roles"];

const BY_ROLE: Record<Role, readonly Permission[]> = {
  member: MEMBER,
  admin: ADMIN,
  owner: OWNER,
};

export function can(role: Role, permission: Permission): boolean {
  return BY_ROLE[role].includes(permission);
}
