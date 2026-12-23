import { describe, expect, it } from "vitest";
import type { LegQuery } from "../types";
import { getAirlineSite } from "./index";
import { qatar } from "./qatar";

const query: LegQuery = {
  origin: "DOH",
  destination: "LHR",
  date: "2026-12-01",
  cabin: "business",
  passengers: 1,
};

// The link format is SPECULATIVE (see qatar.ts); these tests pin the current
// best guess so a later correction is a deliberate, visible change.
describe("Qatar award search link", () => {
  it("opens the award finder with the redemption flag and the route", () => {
    const parameters = new URL(qatar.buildSearchUrl(query)).searchParams;
    expect(parameters.get("bookingType")).toBe("redemption");
    expect(parameters.get("fromStation")).toBe("DOH");
    expect(parameters.get("toStation")).toBe("LHR");
    expect(parameters.get("departing")).toBe("2026-12-01");
    expect(parameters.get("tripType")).toBe("O");
  });

  it("maps the cabin, with no premium economy on Qatar", () => {
    const business = new URL(qatar.buildSearchUrl(query)).searchParams;
    expect(business.get("cabin")).toBe("Business");
    const premium = new URL(
      qatar.buildSearchUrl({ ...query, cabin: "premium_economy" }),
    ).searchParams;
    expect(premium.get("cabin")).toBe("Economy");
  });

  it("carries the number of passengers", () => {
    const parameters = new URL(qatar.buildSearchUrl({ ...query, passengers: 4 })).searchParams;
    expect(parameters.get("adults")).toBe("4");
  });

  it("never lets form values break out of their parameter", () => {
    const url = new URL(qatar.buildSearchUrl({ ...query, origin: "A&cabin=First" }));
    expect(url.searchParams.get("fromStation")).toBe("A&cabin=First");
    expect(url.searchParams.get("cabin")).toBe("Business");
    expect(url.hostname).toBe("www.qatarairways.com");
  });

  it("is marked unconfirmed until a real capture", () => {
    // Below 1.0.0 on purpose; raise it only once confirmed against a real search.
    expect(qatar.version).toBe("0.1.0");
  });
});

describe("getAirlineSite", () => {
  it("finds Qatar now that it has a connector", () => {
    expect(getAirlineSite("qatar")).toBe(qatar);
  });
});
