import { describe, expect, it } from "vitest";
import { makeSearch, makeUser } from "@/core/test-fixtures";
import { filterSearches, NO_FILTERS, peopleInHistory } from "./history-filter";

const sam = makeUser({ id: "user-sam", name: "Sam Rivera" });
const alex = makeUser({ id: "user-alex", name: "Alex Morgan" });

const searches = [
  makeSearch({ id: "s1", userId: "user-sam", origin: "EWR", destination: "LHR" }),
  makeSearch({
    id: "s2",
    userId: "user-alex",
    airlineId: "airline-other",
    origin: "SFO",
    destination: "NRT",
    createdAt: "2026-11-10T12:00:00.000Z",
  }),
  makeSearch({ id: "s3", userId: "user-gone", origin: "JFK", destination: "LHR" }),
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
