import { describe, expect, it } from "vitest";
import { makeSearch } from "@/core/test-fixtures";
import type { TripLeg } from "@/core/types";
import { ownRecentSearches, RECENT_SEARCH_LIMIT, searchAgainQuery } from "./recent-search-helpers";

const TODAY = "2026-11-13";

/** A one-way business-class flight from Newark to London on the given day. */
function outboundOn(date: string): TripLeg {
  return { origin: "EWR", destination: "LHR", date, cabin: "business" };
}

describe("ownRecentSearches", () => {
  it("lists only the searches of the given person", () => {
    const mine = makeSearch({ id: "mine", userId: "user-sam" });
    const theirs = makeSearch({ id: "theirs", userId: "user-ana" });

    expect(ownRecentSearches([theirs, mine], "user-sam")).toEqual([mine]);
  });

  it("puts the newest search first", () => {
    const older = makeSearch({ id: "older", createdAt: "2026-11-12T08:00:00.000Z" });
    const newer = makeSearch({ id: "newer", createdAt: "2026-11-13T08:00:00.000Z" });

    const recent = ownRecentSearches([older, newer], "user-sam");

    expect(recent.map((search) => search.id)).toEqual(["newer", "older"]);
  });

  it("stops at the limit", () => {
    const many = Array.from({ length: RECENT_SEARCH_LIMIT + 3 }, (_, index) =>
      makeSearch({ id: `search-${index}` }),
    );

    expect(ownRecentSearches(many, "user-sam")).toHaveLength(RECENT_SEARCH_LIMIT);
    expect(ownRecentSearches(many, "user-sam", 2)).toHaveLength(2);
  });

  it("leaves the list it was given untouched", () => {
    const older = makeSearch({ id: "older", createdAt: "2026-11-12T08:00:00.000Z" });
    const newer = makeSearch({ id: "newer", createdAt: "2026-11-13T08:00:00.000Z" });
    const searches = [older, newer];

    ownRecentSearches(searches, "user-sam");

    expect(searches).toEqual([older, newer]);
  });
});

describe("searchAgainQuery", () => {
  it("returns only the trip values of the search", () => {
    const search = makeSearch({ legs: [outboundOn("2026-12-01")], passengers: 2 });

    expect(searchAgainQuery(search, TODAY)).toEqual({
      tripType: "one_way",
      legs: [{ origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "business" }],
      passengers: 2,
    });
  });

  it("gives back every flight of a round trip", () => {
    const legs: TripLeg[] = [
      outboundOn("2026-12-01"),
      { origin: "LHR", destination: "EWR", date: "2026-12-08", cabin: "premium_economy" },
    ];
    const search = makeSearch({ tripType: "round_trip", legs, passengers: 3 });

    expect(searchAgainQuery(search, TODAY)).toEqual({
      tripType: "round_trip",
      legs,
      passengers: 3,
    });
  });

  it("returns null once the flight date has passed", () => {
    expect(searchAgainQuery(makeSearch({ legs: [outboundOn("2026-11-12")] }), TODAY)).toBeNull();
  });

  it("returns null when the first flight of a trip has passed, even if the return has not", () => {
    const search = makeSearch({
      tripType: "round_trip",
      legs: [
        outboundOn("2026-11-12"),
        { origin: "LHR", destination: "EWR", date: "2026-11-20", cabin: "business" },
      ],
    });

    expect(searchAgainQuery(search, TODAY)).toBeNull();
  });

  it("still allows a flight today", () => {
    expect(searchAgainQuery(makeSearch({ legs: [outboundOn(TODAY)] }), TODAY)).not.toBeNull();
  });
});
