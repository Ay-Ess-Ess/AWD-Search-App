import { describe, expect, it } from "vitest";
import { makeSearch, makeUser } from "@/core/test-fixtures";
import type { AirportCode, TripLeg } from "@/core/types";
import { filterSearches, NO_FILTERS, peopleInHistory } from "./history-filter";

const sam = makeUser({ id: "user-sam", name: "Sam Rivera" });
const alex = makeUser({ id: "user-alex", name: "Alex Morgan" });

/** One business-class flight on 1 December between two airports. */
function flight(origin: AirportCode, destination: AirportCode, date = "2026-12-01"): TripLeg {
  return { origin, destination, date, cabin: "business" };
}

const searches = [
  makeSearch({ id: "s1", userId: "user-sam", legs: [flight("EWR", "LHR")] }),
  makeSearch({
    id: "s2",
    userId: "user-alex",
    airlineId: "airline-other",
    legs: [flight("SFO", "NRT")],
    createdAt: "2026-11-10T12:00:00.000Z",
  }),
  makeSearch({ id: "s3", userId: "user-gone", legs: [flight("JFK", "LHR")] }),
];

function ids(list: readonly { id: string }[]): string[] {
  return list.map((search) => search.id);
}

describe("filterSearches", () => {
  it("keeps everything without filters", () => {
    expect(ids(filterSearches(searches, NO_FILTERS))).toEqual(["s1", "s2", "s3"]);
  });

  it("keeps one person's searches", () => {
    expect(ids(filterSearches(searches, { ...NO_FILTERS, userId: "user-sam" }))).toEqual(["s1"]);
  });

  it("keeps one airline's searches", () => {
    const filters = { ...NO_FILTERS, airlineId: "airline-other" };
    expect(ids(filterSearches(searches, filters))).toEqual(["s2"]);
  });

  it("matches airport codes in either direction, in any case and separator", () => {
    expect(ids(filterSearches(searches, { ...NO_FILTERS, route: "lhr" }))).toEqual(["s1", "s3"]);
    expect(ids(filterSearches(searches, { ...NO_FILTERS, route: "EWR-LHR" }))).toEqual(["s1"]);
    expect(ids(filterSearches(searches, { ...NO_FILTERS, route: " nrt  sfo " }))).toEqual(["s2"]);
  });

  it("matches an airport that only a later flight of a multi-city trip uses", () => {
    const multiCity = makeSearch({
      id: "s4",
      tripType: "multi_city",
      legs: [
        flight("IAD", "FRA", "2026-12-01"),
        flight("FRA", "ATH", "2026-12-05"),
        flight("ATH", "IAD", "2026-12-12"),
      ],
    });
    const withTrip = [...searches, multiCity];

    expect(ids(filterSearches(withTrip, { ...NO_FILTERS, route: "ath" }))).toEqual(["s4"]);
    // Two codes from different flights of the same trip both have to be on it.
    expect(ids(filterSearches(withTrip, { ...NO_FILTERS, route: "IAD ATH" }))).toEqual(["s4"]);
    expect(ids(filterSearches(withTrip, { ...NO_FILTERS, route: "ATH LHR" }))).toEqual([]);
  });

  it("keeps the searches made between two days, both included", () => {
    const filters = { ...NO_FILTERS, dateFrom: "2026-11-09", dateTo: "2026-11-11" };
    expect(ids(filterSearches(searches, filters))).toEqual(["s2"]);
    expect(ids(filterSearches(searches, { ...NO_FILTERS, dateFrom: "2026-11-12" }))).toEqual([
      "s1",
      "s3",
    ]);
  });
});

describe("peopleInHistory", () => {
  it("lists each person once with a count, team by name first, former members last", () => {
    const extra = makeSearch({ id: "s4", userId: "user-sam" });
    expect(peopleInHistory([...searches, extra], [sam, alex])).toEqual([
      { userId: "user-alex", name: "Alex Morgan", searchCount: 1 },
      { userId: "user-sam", name: "Sam Rivera", searchCount: 2 },
      { userId: "user-gone", name: null, searchCount: 1 },
    ]);
  });
});
