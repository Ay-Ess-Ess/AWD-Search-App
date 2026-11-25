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
    // Distinct destinations, so ordering (not de-duping) is what is tested.
    const older = makeSearch({
      id: "older",
      createdAt: "2026-11-12T08:00:00.000Z",
      legs: [{ origin: "EWR", destination: "CDG", date: "2026-12-01", cabin: "business" }],
    });
    const newer = makeSearch({ id: "newer", createdAt: "2026-11-13T08:00:00.000Z" });

    const recent = ownRecentSearches([older, newer], "user-sam");

    expect(recent.map((search) => search.id)).toEqual(["newer", "older"]);
  });

  it("stops at the limit", () => {
    const many = Array.from({ length: RECENT_SEARCH_LIMIT + 3 }, (_, index) =>
      makeSearch({
        id: `search-${index}`,
        // A distinct destination each, so the limit (not the de-duping) is what trims.
        legs: [{ origin: "EWR", destination: `X${String(index).padStart(2, "0")}`, date: "2026-12-01", cabin: "business" }], // prettier-ignore
      }),
    );

    expect(ownRecentSearches(many, "user-sam")).toHaveLength(RECENT_SEARCH_LIMIT);
    expect(ownRecentSearches(many, "user-sam", 2)).toHaveLength(2);
  });

  it("shows a repeated trip once, keeping its most recent run", () => {
    const newer = makeSearch({ id: "newer", createdAt: "2026-11-13T08:00:00.000Z" });
    const older = makeSearch({ id: "older", createdAt: "2026-11-12T08:00:00.000Z" });
    const oldest = makeSearch({ id: "oldest", createdAt: "2026-11-11T08:00:00.000Z" });

    // All three are the same trip (makeSearch's default EWR -> LHR).
    expect(ownRecentSearches([older, newer, oldest], "user-sam").map((s) => s.id)).toEqual([
      "newer",
    ]);
  });

  it("keeps trips that differ in any detail apart", () => {
    const base = { createdAt: "2026-11-13T09:00:00.000Z" };
    const business = makeSearch({ id: "business", ...base });
    const economy = makeSearch({
      id: "economy",
      createdAt: "2026-11-13T08:00:00.000Z",
      legs: [{ origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "economy" }],
    });
    const twoPax = makeSearch({
      id: "two-pax",
      createdAt: "2026-11-13T07:00:00.000Z",
      passengers: 2,
    });
    const otherAirline = makeSearch({
      id: "other-airline",
      createdAt: "2026-11-13T06:00:00.000Z",
      airlineId: "airline-aa",
    });

    const recent = ownRecentSearches([business, economy, twoPax, otherAirline], "user-sam");
    expect(recent.map((s) => s.id)).toEqual(["business", "economy", "two-pax", "other-airline"]);
  });

  it("drops repeats before the limit, so duplicates never crowd out other trips", () => {
    const repeat = (id: string, createdAt: string) => makeSearch({ id, createdAt });
    const cdg = makeSearch({
      id: "cdg",
      createdAt: "2026-11-12T00:00:00.000Z",
      legs: [{ origin: "EWR", destination: "CDG", date: "2026-12-01", cabin: "business" }],
    });
    const searches = [
      repeat("dup-1", "2026-11-13T09:00:00.000Z"),
      repeat("dup-2", "2026-11-13T08:00:00.000Z"),
      repeat("dup-3", "2026-11-13T07:00:00.000Z"),
      cdg,
    ];

    // Without de-duping, a limit of 2 would be filled by dup-1 and dup-2; here
    // the three repeats collapse to one, so the second distinct trip survives.
    expect(ownRecentSearches(searches, "user-sam", 2).map((s) => s.id)).toEqual(["dup-1", "cdg"]);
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
