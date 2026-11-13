/**
 * Sample data for unit tests. Only test files import this.
 * The people are invented and the email addresses use the reserved test domain.
 */
import type { Airline, Search, User } from "./types";

/** The moment the tests call "now". */
export const NOW = new Date("2026-11-13T09:30:00.000Z");

export function makeAirline(overrides: Partial<Airline> = {}): Airline {
  return {
    id: "airline-united",
    code: "united",
    name: "United",
    enabled: true,
    sitePatterns: [],
    connectorMinVersion: "1.0.0",
    lastOkAt: null,
    lastErrorAt: null,
    ...overrides,
  };
}

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-sam",
    email: "sam@milepost.test",
    name: "Sam Rivera",
    role: "member",
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function makeSearch(overrides: Partial<Search> = {}): Search {
  return {
    id: "search-1",
    userId: "user-sam",
    airlineId: "airline-united",
    tripType: "one_way",
    legs: [{ origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "business" }],
    passengers: 1,
    createdAt: "2026-11-13T09:00:00.000Z",
    ...overrides,
  };
}
