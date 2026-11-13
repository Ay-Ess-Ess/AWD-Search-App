import { describe, expect, it } from "vitest";
import type { SearchQuery } from "../types";
import { getAirlineSite } from "./index";
import { united } from "./united";

const query: SearchQuery = {
  origin: "SFO",
  destination: "NRT",
  date: "2026-12-01",
  cabin: "business",
  passengers: 1,
};

describe("United award search link", () => {
  it("matches the link format confirmed by public sources", () => {
    expect(united.buildSearchUrl(query)).toBe(
      "https://www.united.com/en/us/fsr/choose-flights?f=SFO&t=NRT&d=2026-12-01&tt=1&at=1&sc=7&px=1&taxng=1&newHP=True&clm=7&st=bestmatches&tqp=A",
    );
  });

  it("asks for a one-way search priced in miles", () => {
    const parameters = new URL(united.buildSearchUrl(query)).searchParams;
    expect(parameters.get("tt")).toBe("1");
    expect(parameters.get("at")).toBe("1");
  });

  it("carries the number of passengers", () => {
    const parameters = new URL(united.buildSearchUrl({ ...query, passengers: 4 })).searchParams;
    expect(parameters.get("px")).toBe("4");
  });

  it("never lets form values break out of their parameter", () => {
    const url = new URL(united.buildSearchUrl({ ...query, origin: "A&at=0" }));
    expect(url.searchParams.get("f")).toBe("A&at=0");
    expect(url.searchParams.get("at")).toBe("1");
    expect(url.hostname).toBe("www.united.com");
  });
});

describe("getAirlineSite", () => {
  it("finds an airline that has a connector", () => {
    expect(getAirlineSite("united")).toBe(united);
  });

  it("returns null for an airline without one", () => {
    expect(getAirlineSite("american")).toBeNull();
    expect(getAirlineSite("")).toBeNull();
  });
});
