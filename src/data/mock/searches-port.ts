/**
 * Searches: the record that a team member opened an airline's results pages
 * for a trip (one way, round trip or multi-city). The options found there
 * are saved separately.
 */
import { AppError } from "@/core/errors";
import { addDays, toIsoDate } from "@/core/format";
import { can } from "@/core/permissions";
import type { Id, Search, SearchQuery } from "@/core/types";
import { searchQuerySchema } from "@/core/validation";
import type { SearchesPort } from "../ports";
import { requireAirline } from "./lookups";
import type { MockStore } from "./store";

/**
 * The trip as the search form checks it, or an "invalid_input" error.
 *
 * The form refuses past days on the viewer's calendar. A server cannot know
 * that calendar, so it accepts one day more: a person west of the server can
 * still be on yesterday's date.
 */
function validTrip(input: SearchQuery, now: Date): SearchQuery {
  const earliestDay = addDays(toIsoDate(now), -1);
  const result = searchQuerySchema(earliestDay).safeParse(input);
  if (!result.success) throw new AppError("invalid_input");
  return result.data;
}

export function createSearchesPort(store: MockStore): SearchesPort {
  return {
    list: () =>
      store.read("workspace.use", (call) =>
        call.state.searches
          // The full history is for admins. Everybody else gets their own searches only.
          .filter((search) => can(call.user.role, "history.view") || search.userId === call.user.id)
          // The list is kept newest first already; sorting keeps that promise
          // even if saved data ever arrives in another order.
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
      ),

    create: (input: SearchQuery & { airlineId: Id }) =>
      store.change("workspace.use", (call) => {
        const airline = requireAirline(call.state, input.airlineId);
        // A switched-off airline has no search button; the server refuses it too.
        if (!airline.enabled) throw new AppError("forbidden");
        const trip = validTrip(input, call.now);

        const search: Search = {
          id: call.newId(),
          userId: call.user.id,
          airlineId: airline.id,
          createdAt: call.now.toISOString(),
          tripType: trip.tripType,
          legs: trip.legs,
          passengers: trip.passengers,
        };
        call.state.searches.unshift(search);
        return search;
      }),
  };
}
