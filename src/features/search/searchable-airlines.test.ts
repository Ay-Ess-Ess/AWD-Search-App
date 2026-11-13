import { describe, expect, it } from "vitest";
import { makeAirline } from "@/core/test-fixtures";
import { searchableAirlines, toSearchableAirline } from "./searchable-airlines";

describe("toSearchableAirline", () => {
  it("pairs a switched-on airline with its site definition", () => {
    const united = makeAirline();

    const entry = toSearchableAirline(united);

    expect(entry?.airline).toBe(united);
    expect(entry?.site.code).toBe("united");
  });

  it("returns null for an airline that is switched off", () => {
    expect(toSearchableAirline(makeAirline({ enabled: false }))).toBeNull();
  });

  it("returns null for an airline without a site definition", () => {
    expect(toSearchableAirline(makeAirline({ code: "no-such-airline" }))).toBeNull();
  });
});

describe("searchableAirlines", () => {
  it("keeps only the airlines that can be opened, in their original order", () => {
    const united = makeAirline();
    const switchedOff = makeAirline({ id: "airline-off", enabled: false });
    const withoutSite = makeAirline({ id: "airline-new", code: "no-such-airline" });

    const searchable = searchableAirlines([switchedOff, united, withoutSite]);

    expect(searchable.map((entry) => entry.airline.id)).toEqual(["airline-united"]);
  });

  it("returns an empty list when no airline qualifies", () => {
    expect(searchableAirlines([])).toEqual([]);
  });
});
