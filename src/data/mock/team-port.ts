/**
 * The team: who is on it, invitations, roles and removals. The rules about
 * who may do what to whom are checked here, because hiding a button in the
 * interface is not protection.
 */
import { AppError } from "@/core/errors";
import { can } from "@/core/permissions";
import { ROLES, type User } from "@/core/types";
import type { TeamPort } from "../ports";
import { requirePermission } from "./access";
import { recordAudit } from "./audit-log";
import { requireTeamMember } from "./lookups";
import type { MockStore } from "./store";

/** Deliberately loose: something, an @, something with a dot. The form does the fine checks. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createTeamPort(store: MockStore): TeamPort {
  return {
    list: () => store.read("workspace.use", (call) => call.state.users),

    invite: (input) =>
      store.change("team.manage", (call) => {
        const email = input.email.trim().toLowerCase();
        const name = input.name.trim();
        if (!EMAIL_SHAPE.test(email) || name === "") throw new AppError("invalid_input");

        // Nobody is invited as an owner: ownership is given later, by an owner.
        if (input.role !== "member" && input.role !== "admin") throw new AppError("invalid_input");
        if (input.role === "admin") requirePermission(call.user, "team.manage_roles");

        const alreadyOnTeam = call.state.users.some((user) => user.email.toLowerCase() === email);
        if (alreadyOnTeam) throw new AppError("conflict");

        const invited: User = {
          id: call.newId(),
          email,
          name,
          role: input.role,
          status: "invited",
          createdAt: call.now.toISOString(),
        };
        call.state.users.push(invited);
        recordAudit(call, "team.invited", invited.email, null, invited.role);
        // The demo has no passwords, so there is nothing to hand over.
        return { user: invited, startingPassword: null };
      }),

    setRole: (userId, role) =>
      store.change("team.manage_roles", (call) => {
        const member = requireTeamMember(call.state, userId);
        if (!ROLES.includes(role)) throw new AppError("invalid_input");
        // Nobody changes their own role: an owner could lock everyone out by mistake.
        if (member.id === call.user.id) throw new AppError("forbidden");

        const otherOwners = call.state.users.filter(
          (user) => user.role === "owner" && user.id !== member.id,
        );
        const demotesLastOwner =
          member.role === "owner" && role !== "owner" && otherOwners.length === 0;
        if (demotesLastOwner) throw new AppError("forbidden");

        if (member.role === role) return member;

        const previousRole = member.role;
        member.role = role;
        recordAudit(call, "team.role_changed", member.email, previousRole, role);
        return member;
      }),

    remove: (userId) =>
      store.change("team.manage", (call) => {
        const member = requireTeamMember(call.state, userId);
        if (member.id === call.user.id) throw new AppError("forbidden");
        if (member.role === "owner") throw new AppError("forbidden");
        // Removing an admin is reserved for people who may also appoint admins.
        if (member.role === "admin" && !can(call.user.role, "team.manage_roles")) {
          throw new AppError("forbidden");
        }

        call.state.users = call.state.users.filter((user) => user.id !== member.id);
        recordAudit(call, "team.removed", member.email, member.role, null);
      }),

    resetPassword: (userId) =>
      store.change("team.manage", (call) => {
        const member = requireTeamMember(call.state, userId);
        // The demo has no passwords; the audit entry is the only trace, as on the server.
        recordAudit(call, "team.password_reset", member.email, null, null);
        return { startingPassword: null };
      }),
  };
}
