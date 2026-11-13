import "server-only";

/**
 * The team: who is on it, new accounts, roles, removals and password resets.
 * Passwords live in Supabase Auth; the `profiles` table holds the name, the
 * role and the status. There is no email sending: a new or reset account
 * gets a starting password that the admin hands over.
 *
 * The rules about who may do what to whom are the same as on demo data.
 */
import { z } from "zod";
import { AppError } from "@/core/errors";
import { can } from "@/core/permissions";
import { ROLES, type User } from "@/core/types";
import { inviteSchema } from "@/core/validation";
import type { TeamPort } from "@/data/ports";
import { recordAudit } from "../audit";
import { db } from "../db";
import { requireTeamMember } from "../lookups";
import { newStartingPassword } from "../passwords";
import { toUser, type ProfileRow } from "../rows";
import { requirePermission } from "../session";
import { adminAuth } from "../supabase";
import { idSchema, noArgs, type RpcArea } from "./define";

export const teamApi: RpcArea<TeamPort> = {
  list: {
    permission: "workspace.use",
    args: noArgs,
    run: async () => {
      const rows = await db()<ProfileRow[]>`
        select id, email, name, role, status, created_at from public.profiles order by created_at
      `;
      return rows.map(toUser);
    },
  },

  invite: {
    permission: "team.manage",
    args: z.tuple([inviteSchema]),
    run: async (call, input) => {
      const email = input.email.toLowerCase();
      // Nobody is invited as an owner (the schema refuses it); admins need the owner's permission.
      if (input.role === "admin") requirePermission(call.user, "team.manage_roles");

      const [existing] = await db()`select 1 from public.profiles where lower(email) = ${email}`;
      if (existing !== undefined) throw new AppError("conflict");

      const startingPassword = newStartingPassword();
      const created = await adminAuth().createUser({
        email,
        password: startingPassword,
        // There is no email to confirm: the admin vouches for the address.
        email_confirm: true,
        user_metadata: { name: input.name },
      });
      if (created.error !== null) {
        // An account with this email exists in Auth already (left behind earlier).
        if (created.error.code === "email_exists") throw new AppError("conflict");
        throw new AppError("unknown", created.error.message);
      }
      const accountId = created.data.user.id;

      try {
        const user = await db().begin(async (sql) => {
          const [row] = await sql<ProfileRow[]>`
            insert into public.profiles (id, email, name, role, status, created_at)
            values (${accountId}, ${email}, ${input.name}, ${input.role}, 'invited', ${call.now})
            returning id, email, name, role, status, created_at
          `;
          await recordAudit(sql, call, "team.invited", email, null, input.role);
          return toUser(row);
        });
        return { user, startingPassword };
      } catch (error) {
        // Without its profile the account would be a stranger: remove it again.
        await adminAuth().deleteUser(accountId);
        throw error;
      }
    },
  },

  setRole: {
    permission: "team.manage_roles",
    args: z.tuple([idSchema, z.enum(ROLES)]),
    run: (call, userId, role) =>
      db().begin(async (sql) => {
        // Locks the team while the "last owner" rule is checked.
        await sql`lock table public.profiles in share row exclusive mode`;
        const member = await requireTeamMember(sql, userId);
        // Nobody changes their own role: an owner could lock everyone out by mistake.
        if (member.id === call.user.id) throw new AppError("forbidden");

        const [owners] = await sql<{ count: number }[]>`
          select count(*)::int as count from public.profiles
          where role = 'owner' and id <> ${member.id}
        `;
        const demotesLastOwner = member.role === "owner" && role !== "owner" && owners?.count === 0;
        if (demotesLastOwner) throw new AppError("forbidden");
        if (member.role === role) return member;

        const [row] = await sql<ProfileRow[]>`
          update public.profiles set role = ${role} where id = ${member.id}
          returning id, email, name, role, status, created_at
        `;
        await recordAudit(sql, call, "team.role_changed", member.email, member.role, role);
        return toUser(row);
      }),
  },

  remove: {
    permission: "team.manage",
    args: z.tuple([idSchema]),
    run: async (call, userId) => {
      const member: User = await requireTeamMember(db(), userId);
      if (member.id === call.user.id) throw new AppError("forbidden");
      if (member.role === "owner") throw new AppError("forbidden");
      // Removing an admin is reserved for people who may also appoint admins.
      if (member.role === "admin" && !can(call.user.role, "team.manage_roles")) {
        throw new AppError("forbidden");
      }

      // Deleting the account also deletes the profile (the table says
      // "on delete cascade"); their searches stay in the history.
      const deleted = await adminAuth().deleteUser(member.id);
      if (deleted.error !== null && deleted.error.status !== 404) {
        throw new AppError("unknown", deleted.error.message);
      }
      await db()`delete from public.profiles where id = ${member.id}`;
      await recordAudit(db(), call, "team.removed", member.email, member.role, null);
    },
  },

  resetPassword: {
    permission: "team.manage",
    args: z.tuple([idSchema]),
    run: async (call, userId) => {
      const member = await requireTeamMember(db(), userId);
      const startingPassword = newStartingPassword();
      const updated = await adminAuth().updateUserById(member.id, { password: startingPassword });
      if (updated.error !== null) throw new AppError("unknown", updated.error.message);
      await recordAudit(db(), call, "team.password_reset", member.email, null, null);
      return { startingPassword };
    },
  },
};
