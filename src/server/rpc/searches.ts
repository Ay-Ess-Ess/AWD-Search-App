import "server-only";

/**
 * Searches: the record that a team member opened an airline's results pages
 * for a trip. Admins see the whole team's history; everybody else only their
 * own searches.
 */
import { z } from "zod";
import { AppError } from "@/core/errors";
import { addDays, toIsoDate } from "@/core/format";
import { can } from "@/core/permissions";
import type { Id, SearchQuery } from "@/core/types";
import { searchQuerySchema } from "@/core/validation";
import type { SearchesPort } from "@/data/ports";
import { db } from "../db";
import { requireAirline } from "../lookups";
import { applyRetention } from "../retention";
import { toSearch, type SearchRow } from "../rows";
import { type RpcArea } from "./define";

/** The newest searches only: plenty for the lists, and the request stays small. */
const SEARCH_LIMIT = 2000;

/**
 * The trip as the search form checks it, or an "invalid_input" error.
 *
 * The form refuses past days on the viewer's calendar. The server does not
 * know that calendar, so it accepts one day more: a person west of the
 * server can still be on yesterday's date.
 */
function validTrip(input: unknown, now: Date): SearchQuery {
  const earliestDay = addDays(toIsoDate(now), -1);
  const result = searchQuerySchema(earliestDay).safeParse(input);
  if (!result.success) throw new AppError("invalid_input");
  return result.data;
}

/** The trip itself is checked inside `create`, with the full search rules. */
const newSearchSchema = z.custom<SearchQuery & { airlineId: Id }>(
  (value) =>
    typeof value === "object" &&
    value !== null &&
    "airlineId" in value &&
    typeof value.airlineId === "string",
);

export const searchesApi: RpcArea<SearchesPort> = {
  list: {
    permission: "workspace.use",
    args: z.tuple([]),
    run: async (call) => {
      await applyRetention(db(), call.now);
      const rows = can(call.user.role, "history.view")
        ? await db()<SearchRow[]>`
            select * from public.searches order by created_at desc limit ${SEARCH_LIMIT}
          `
        : await db()<SearchRow[]>`
            select * from public.searches where user_id = ${call.user.id}
            order by created_at desc limit ${SEARCH_LIMIT}
          `;
      return rows.map(toSearch);
    },
  },

  create: {
    permission: "workspace.use",
    args: z.tuple([newSearchSchema]),
    run: async (call, input) => {
      const airlineId = z.uuid().safeParse(input.airlineId);
      if (!airlineId.success) throw new AppError("not_found");
      const airline = await requireAirline(db(), airlineId.data);
      // A switched-off airline has no search button; the server refuses it too.
      if (!airline.enabled) throw new AppError("forbidden");
      const trip = validTrip(input, call.now);

      const sql = db();
      const [row] = await sql<SearchRow[]>`
        insert into public.searches (user_id, airline_id, trip_type, legs, passengers, created_at)
        values (
          ${call.user.id}, ${airline.id}, ${trip.tripType},
          ${sql.json(trip.legs as unknown as Parameters<typeof sql.json>[0])}, ${trip.passengers}, ${call.now}
        )
        returning *
      `;
      return toSearch(row);
    },
  },
};
