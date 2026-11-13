/** Tests for the rules of a trip: flight counts, return flights, and splitting a trip into searches. */
import { describe, expect, it } from "vitest";
import {
  LEG_COUNT_LIMITS,
  MAX_TRIP_LEGS,
  fliesBack,
  hasValidLegCount,
  legQueries,
  sameTrip,
  tripAirports,
} from "./trips";
import { TRIP_TYPES, type SearchQuery, type TripLeg } from "./types";

/** A flight on December 1st in business, between the given airports. */
function leg(origin: string, destination: string, overrides: Partial<TripLeg> = {}): TripLeg {
  return { origin, destination, date: "2026-12-01", cabin: "business", ...overrides };
}

const oneWay: SearchQuery = {
  tripType: "one_way",
  legs: [leg("EWR", "LHR")],
  passengers: 1,
};

const roundTrip: SearchQuery = {
  tripType: "round_trip",
  legs: [leg("EWR", "LHR"), leg("LHR", "EWR", { date: "2026-12-08", cabin: "economy" })],
  passengers: 2,
};

const multiCity: SearchQuery = {
  tripType: "multi_city",
  legs: [
    leg("SFO", "NRT"),
    leg("NRT", "SIN", { date: "2026-12-05" }),
    leg("SIN", "SFO", { date: "2026-12-10", cabin: "first" }),
  ],
  passengers: 3,
};

/** A copy that shares no objects with the original, so equality cannot come from sameness. */
function copyOf(query: SearchQuery): SearchQuery {
  return { ...query, legs: query.legs.map((flight) => ({ ...flight })) };
}

describe("MAX_TRIP_LEGS and LEG_COUNT_LIMITS", () => {
  it("allows at most five flights", () => {
    expect(MAX_TRIP_LEGS).toBe(5);
  });

  it("gives one flight to a one-way trip, two to a round trip and two to five to a multi-city trip", () => {
    expect(LEG_COUNT_LIMITS).toEqual({
      one_way: { min: 1, max: 1 },
      round_trip: { min: 2, max: 2 },
      multi_city: { min: 2, max: MAX_TRIP_LEGS },
    });
  });

  it("has limits for every trip type, none above the maximum", () => {
    for (const tripType of TRIP_TYPES) {
      const { min, max } = LEG_COUNT_LIMITS[tripType];
      expect(min).toBeGreaterThanOrEqual(1);
      expect(max).toBeGreaterThanOrEqual(min);
      expect(max).toBeLessThanOrEqual(MAX_TRIP_LEGS);
    }
  });
});

describe("hasValidLegCount", () => {
  it("takes exactly one flight for a one-way trip", () => {
    expect(hasValidLegCount("one_way", 1)).toBe(true);
    expect(hasValidLegCount("one_way", 0)).toBe(false);
    expect(hasValidLegCount("one_way", 2)).toBe(false);
  });

  it("takes exactly two flights for a round trip", () => {
    expect(hasValidLegCount("round_trip", 2)).toBe(true);
    expect(hasValidLegCount("round_trip", 1)).toBe(false);
    expect(hasValidLegCount("round_trip", 3)).toBe(false);
  });

  it("takes two to five flights for a multi-city trip", () => {
    for (const count of [2, 3, 4, 5]) {
      expect(hasValidLegCount("multi_city", count)).toBe(true);
    }
    for (const count of [0, 1, 6]) {
      expect(hasValidLegCount("multi_city", count)).toBe(false);
    }
  });
});

describe("fliesBack", () => {
  it("is true for the same two airports the other way round", () => {
    expect(fliesBack(leg("EWR", "LHR"), leg("LHR", "EWR"))).toBe(true);
  });

  it("is false for the same direction again", () => {
    expect(fliesBack(leg("EWR", "LHR"), leg("EWR", "LHR"))).toBe(false);
  });

  it("is false when only one of the two airports matches", () => {
    // Back to another airport, and back from another airport.
    expect(fliesBack(leg("EWR", "LHR"), leg("LHR", "JFK"))).toBe(false);
    expect(fliesBack(leg("EWR", "LHR"), leg("LGW", "EWR"))).toBe(false);
  });

  it("needs only the airports, not the date or the cabin", () => {
    expect(
      fliesBack({ origin: "EWR", destination: "LHR" }, { origin: "LHR", destination: "EWR" }),
    ).toBe(true);
  });
});

describe("legQueries", () => {
  it("gives one search per flight, in the order they are flown, each with the trip's travellers", () => {
    expect(legQueries(multiCity)).toEqual([
      { ...multiCity.legs[0], passengers: 3 },
      { ...multiCity.legs[1], passengers: 3 },
      { ...multiCity.legs[2], passengers: 3 },
    ]);
  });

  it("keeps the date and the cabin of each flight", () => {
    expect(legQueries(roundTrip)).toEqual([
      { origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "business", passengers: 2 },
      { origin: "LHR", destination: "EWR", date: "2026-12-08", cabin: "economy", passengers: 2 },
    ]);
  });

  it("gives a one-way trip one search", () => {
    expect(legQueries(oneWay)).toEqual([{ ...oneWay.legs[0], passengers: 1 }]);
  });

  it("leaves the trip itself unchanged", () => {
    const before = copyOf(roundTrip);
    legQueries(roundTrip);
    expect(roundTrip).toEqual(before);
    expect(roundTrip.legs[0]).not.toHaveProperty("passengers");
  });

  it("gives no searches for a trip without flights", () => {
    expect(legQueries({ ...oneWay, legs: [] })).toEqual([]);
  });
});

describe("tripAirports", () => {
  it("lists the two airports of a one-way trip", () => {
    expect(tripAirports(oneWay)).toEqual(["EWR", "LHR"]);
  });

  it("lists each airport of a round trip once", () => {
    expect(tripAirports(roundTrip)).toEqual(["EWR", "LHR"]);
  });

  it("lists the airports of a multi-city trip in the order they are flown, each once", () => {
    expect(tripAirports(multiCity)).toEqual(["SFO", "NRT", "SIN"]);
  });

  it("includes the airport a flight leaves from after a gap", () => {
    expect(tripAirports({ legs: [leg("IAD", "FRA"), leg("MUC", "IAD")] })).toEqual([
      "IAD",
      "FRA",
      "MUC",
    ]);
  });

  it("is empty for a trip without flights", () => {
    expect(tripAirports({ legs: [] })).toEqual([]);
  });
});

describe("sameTrip", () => {
  it("is true for the same trip in different objects", () => {
    for (const query of [oneWay, roundTrip, multiCity]) {
      expect(sameTrip(query, copyOf(query))).toBe(true);
    }
  });

  it("is false for another trip type", () => {
    expect(sameTrip(roundTrip, { ...copyOf(roundTrip), tripType: "multi_city" })).toBe(false);
  });

  it("is false for another number of travellers", () => {
    expect(sameTrip(oneWay, { ...copyOf(oneWay), passengers: 2 })).toBe(false);
  });

  it("is false when one trip has more flights, whichever comes first", () => {
    const longer: SearchQuery = {
      ...copyOf(multiCity),
      legs: [...multiCity.legs, leg("SFO", "LAX")],
    };
    expect(sameTrip(multiCity, longer)).toBe(false);
    expect(sameTrip(longer, multiCity)).toBe(false);
  });

  it("is false when any field of any flight differs", () => {
    const changes: Partial<TripLeg>[] = [
      { origin: "OAK" },
      { destination: "HND" },
      { date: "2026-12-02" },
      { cabin: "premium_economy" },
    ];
    for (const change of changes) {
      for (const index of [0, 2]) {
        const other = copyOf(multiCity);
        other.legs[index] = { ...other.legs[index], ...change };
        expect(sameTrip(multiCity, other)).toBe(false);
      }
    }
  });

  it("is false for the same flights in another order", () => {
    const reversed: SearchQuery = { ...copyOf(roundTrip), legs: [...roundTrip.legs].reverse() };
    expect(sameTrip(roundTrip, reversed)).toBe(false);
  });
});
