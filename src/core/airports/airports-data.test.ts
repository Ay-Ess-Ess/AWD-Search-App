/**
 * Checks the generated airport list (airports.data.json) itself: a bad
 * download or a changed file layout should fail here, not in the autocomplete.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadAirports } from "./load";
import { airportLabel, findAirport, searchAirports } from "./search";
import type { Airport } from "./types";

const WELL_KNOWN_CODES = [
  "EWR",
  "LHR",
  "ORD",
  "DEN",
  "SFO",
  "NRT",
  "HND",
  "FRA",
  "IAD",
  "JFK",
  "LAX",
  "SYD",
  "KIV",
  "OTP",
  "CDG",
  "DXB",
  "SIN",
];

// Reading the data file can take a while on a busy machine, so it is loaded
// once, with a generous time limit, instead of inside every test.
const LOAD_TIMEOUT_MS = 60_000;

describe("the generated airport list", () => {
  let airports: Airport[] = [];

  beforeAll(async () => {
    airports = await loadAirports();
  }, LOAD_TIMEOUT_MS);

  it("has a plausible number of airports", () => {
    expect(airports.length).toBeGreaterThanOrEqual(2000);
    expect(airports.length).toBeLessThanOrEqual(5000);
  });

  it("contains the well-known airports", () => {
    const missing = WELL_KNOWN_CODES.filter((code) => findAirport(airports, code) === null);
    expect(missing).toEqual([]);
  });

  it("has unique three-letter codes in capital letters, sorted A to Z", () => {
    const codes = airports.map((airport) => airport.code);

    expect(codes.filter((code) => !/^[A-Z]{3}$/.test(code))).toEqual([]);
    expect(new Set(codes).size).toBe(codes.length);
    expect([...codes].sort()).toEqual(codes);
  });

  it("gives every airport a name and a two-letter country", () => {
    const incomplete = airports.filter(
      (airport) => airport.name === "" || !/^[A-Z]{2}$/.test(airport.country),
    );
    expect(incomplete).toEqual([]);
  });

  it("has no stray spaces in names and cities", () => {
    const untidy = airports.filter((airport) => {
      const texts = [airport.name, airport.city];
      return texts.some((text) => text !== text.trim() || /\s\s/.test(text));
    });
    expect(untidy).toEqual([]);
  });

  it("finds each well-known airport first by its code and by its own label", () => {
    for (const code of WELL_KNOWN_CODES) {
      const airport = findAirport(airports, code);
      if (airport === null) throw new Error(`${code} is missing from the list.`);

      expect(searchAirports(airports, code.toLowerCase(), 1)).toEqual([airport]);
      expect(searchAirports(airports, airportLabel(airport), 1)).toEqual([airport]);
    }
  });

  it("converts a row into an airport object", () => {
    expect(findAirport(airports, "EWR")).toEqual({
      code: "EWR",
      name: "Newark Liberty International Airport",
      city: "Newark",
      country: "US",
      large: true,
    });
  });

  it("returns the same list on every call", async () => {
    const again = await loadAirports();
    expect(again).toBe(airports);
  });

  it("is searchable without accents", () => {
    expect(searchAirports(airports, "chisinau").map((airport) => airport.code)).toContain("KIV");
    expect(searchAirports(airports, "zurich")[0]?.code).toBe("ZRH");
  });

  it("groups a metro city's airports when its name is typed", () => {
    const newYork = searchAirports(airports, "new york").map((airport) => airport.code);
    // The city's all-airports row (NYC) leads, then its airports grouped
    // together — Newark (EWR) included, though "york" is nowhere in "Newark".
    expect(newYork[0]).toBe("NYC");
    expect(newYork).toContain("JFK");
    expect(newYork).toContain("LGA");
    expect(newYork).toContain("EWR");
  });
});
