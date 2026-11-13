import "server-only";

/**
 * Finds one row by its id and rejects with "not_found" when it does not
 * exist. Inside a transaction, `forUpdate` also locks the row until the
 * transaction ends, so two admins cannot change it at the same moment.
 */
import { z } from "zod";
import { AppError } from "@/core/errors";
import type { Airline, Id, User } from "@/core/types";
import type { Db } from "./db";
import { toAirline, toUser, type AirlineRow, type ProfileRow } from "./rows";

/** Ids are UUIDs: anything else cannot exist, and must not reach a query as a broken value. */
function assertId(id: Id): void {
  if (!z.uuid().safeParse(id).success) throw new AppError("not_found");
}

export async function requireAirline(sql: Db, airlineId: Id, forUpdate = false): Promise<Airline> {
  assertId(airlineId);
  const [row] = forUpdate
    ? await sql<AirlineRow[]>`select * from public.airlines where id = ${airlineId} for update`
    : await sql<AirlineRow[]>`select * from public.airlines where id = ${airlineId}`;
  if (row === undefined) throw new AppError("not_found");
  return toAirline(row);
}

export async function requireTeamMember(sql: Db, userId: Id): Promise<User> {
  assertId(userId);
  const [row] = await sql<ProfileRow[]>`
    select id, email, name, role, status, created_at from public.profiles where id = ${userId}
  `;
  if (row === undefined) throw new AppError("not_found");
  return toUser(row);
}
