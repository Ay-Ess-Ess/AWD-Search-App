/**
 * Finds one row by its id and rejects with "not_found" when it does not
 * exist, the way an API answers a request for an unknown id.
 */
import { AppError } from "@/core/errors";
import type { Airline, Id, Search, User } from "@/core/types";
import type { MockState } from "./state";

export function requireAirline(state: MockState, airlineId: Id): Airline {
  const airline = state.airlines.find((candidate) => candidate.id === airlineId);
  if (airline === undefined) throw new AppError("not_found");
  return airline;
}

export function requireTeamMember(state: MockState, userId: Id): User {
  const member = state.users.find((candidate) => candidate.id === userId);
  if (member === undefined) throw new AppError("not_found");
  return member;
}

export function requireSearch(state: MockState, searchId: Id): Search {
  const search = state.searches.find((candidate) => candidate.id === searchId);
  if (search === undefined) throw new AppError("not_found");
  return search;
}
