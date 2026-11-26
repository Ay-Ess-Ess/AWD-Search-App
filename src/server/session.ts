import "server-only";

/**
 * Who is making the request. Supabase Auth proves who the person is (the
 * signed token in their Authorization header); the `profiles` table says whether they are
 * on the team and with which role. Somebody removed from the team has no
 * profile any more and counts as signed out.
 */
import { AppError } from "@/core/errors";
import { can, type Permission } from "@/core/permissions";
import type { User } from "@/core/types";
import { db } from "./db";
import { toUser, type ProfileRow } from "./rows";
import { sessionAuth } from "./supabase";

/** The signed-in team member, or null. */
/** The Supabase access token from a request's Authorization header, or null. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  const match = header === null ? null : /^Bearer\s+(.+)$/i.exec(header.trim());
  return match === null ? null : match[1];
}

/** The signed-in team member, or null. `token` is their Supabase access token. */
export async function signedInUser(token: string | null): Promise<User | null> {
  if (token === null) return null;
  // Checks the token's signature; a forged or expired token gives an error.
  const { data, error } = await sessionAuth().getClaims(token);
  if (error !== null || data === null) return null;

  const [row] = await db()<ProfileRow[]>`
    select id, email, name, role, status, created_at
    from public.profiles
    where id = ${data.claims.sub}
  `;
  if (row === undefined) return null;

  if (row.status === "invited") {
    // The first sign-in with the starting password: the person has joined.
    await db()`update public.profiles set status = 'active' where id = ${row.id}`;
    return toUser({ ...row, status: "active" });
  }
  return toUser(row);
}

/** The signed-in team member. Rejects with "unauthenticated" when there is none. */
export async function requireUser(token: string | null): Promise<User> {
  const user = await signedInUser(token);
  if (user === null) throw new AppError("unauthenticated");
  return user;
}

/** Rejects with "forbidden" when the user's role does not include the permission. */
export function requirePermission(user: User, permission: Permission): void {
  if (!can(user.role, permission)) throw new AppError("forbidden");
}
