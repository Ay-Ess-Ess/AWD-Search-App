/**
 * Searches: the record that a team member opened an airline's results page
 * for a route and a date. The options found there are saved separately.
 */
import { AppError } from "@/core/errors";
import { can } from "@/core/permissions";
import { CABINS, type Id, type SearchQuery } from "@/core/types";
import type { SearchesPort } from "../ports";
import { isCalendarDay } from "./dates";
import { requireAirline } from "./lookups";
import type { MockStore } from "./store";

/** Rejects a search the search form should never send. */
function assertValidSearch(input: SearchQuery): void {
  const airportsAreValid = input.origin.trim() !== "" && input.destination.trim() !== "";
  // The day must really exist: flight times are worked out from it later.
  const dateIsValid = isCalendarDay(input.date);
  const cabinIsValid = CABINS.includes(input.cabin);
  const passengersAreValid = Number.isInteger(input.passengers) && input.passengers >= 1;

  if (!airportsAreValid || !dateIsValid || !cabinIsValid || !passengersAreValid) {
    throw new AppError("invalid_input");
  }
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
        assertValidSearch(input);

        const search = {
          id: call.newId(),
          userId: call.user.id,
          airlineId: airline.id,
          createdAt: call.now.toISOString(),
          origin: input.origin,
          destination: input.destination,
          date: input.date,
          cabin: input.cabin,
          passengers: input.passengers,
        };
        call.state.searches.unshift(search);
        return search;
      }),
  };
}
