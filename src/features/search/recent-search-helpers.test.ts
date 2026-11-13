import { describe, expect, it } from "vitest";
import { makeSearch } from "@/core/test-fixtures";
import { ownRecentSearches, RECENT_SEARCH_LIMIT, searchAgainQuery } from "./recent-search-helpers";

const TODAY = "2026-11-13";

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
    const search = makeSearch({ date: "2026-12-01", cabin: "business", passengers: 2 });

    expect(searchAgainQuery(search, TODAY)).toEqual({
      origin: "EWR",
      destination: "LHR",
      date: "2026-12-01",
      cabin: "business",
      passengers: 2,
    });
  });

  it("returns null once the flight date has passed", () => {
    expect(searchAgainQuery(makeSearch({ date: "2026-11-12" }), TODAY)).toBeNull();
  });

  it("still allows a flight today", () => {
    expect(searchAgainQuery(makeSearch({ date: TODAY }), TODAY)).not.toBeNull();
  });
});
