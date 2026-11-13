/**
 * Unit tests for the trip form's values and rules: the trip it starts with,
 * how each edit changes the flights (round trips, added and removed flights,
 * the order of the days), when the trip is complete, the first mistake to
 * show, and how an earlier search is put back into the form.
 */
import { describe, expect, it } from "vitest";
import type { Airport } from "@/core/airports";
import { makeSearch } from "@/core/test-fixtures";
import type { TripType } from "@/core/types";
import {
  canAddLeg,
  canRemoveLeg,
  checkTrip,
  earliestDayForLeg,
  EMPTY_TRIP,
  firstTripError,
  normalizeTrip,
  tripFormReducer,
  tripFromSearch,
  type AirportChoice,
  type LegFormValues,
  type TripFormAction,
  type TripFormValues,
} from "./trip-form-state";

const TODAY = "2026-11-13";

// ---------------------------------------------------------------------------
// Airports
// ---------------------------------------------------------------------------

const NEWARK: Airport = {
  code: "EWR",
  name: "Newark Liberty International Airport",
  city: "Newark",
  country: "US",
  large: true,
};

const HEATHROW: Airport = {
  code: "LHR",
  name: "London Heathrow Airport",
  city: "London",
  country: "GB",
  large: true,
};

const CHARLES_DE_GAULLE: Airport = {
  code: "CDG",
  name: "Paris Charles de Gaulle Airport",
  city: "Paris",
  country: "FR",
  large: true,
};

const FIUMICINO: Airport = {
  code: "FCO",
  name: "Rome Fiumicino Airport",
  city: "Rome",
  country: "IT",
  large: true,
};

const AIRPORTS = [NEWARK, HEATHROW, CHARLES_DE_GAULLE, FIUMICINO];

// An airport field once the airport is picked from the list: the airport and its label.
const EWR: AirportChoice = { airport: NEWARK, text: "Newark (EWR)" };
const LHR: AirportChoice = { airport: HEATHROW, text: "London (LHR)" };
const CDG: AirportChoice = { airport: CHARLES_DE_GAULLE, text: "Paris (CDG)" };
const FCO: AirportChoice = { airport: FIUMICINO, text: "Rome (FCO)" };

/** An airport field nobody has typed in. */
const NO_AIRPORT: AirportChoice = { airport: null, text: "" };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A flight of the form. Anything not given is empty, in economy. */
function flight(key: number, fields: Partial<Omit<LegFormValues, "key">> = {}): LegFormValues {
  return {
    key,
    origin: NO_AIRPORT,
    destination: NO_AIRPORT,
    date: "",
    cabin: "economy",
    ...fields,
  };
}

/** Form values with exactly these flights: no trip rules are applied. */
function trip(tripType: TripType, legs: LegFormValues[], passengers = 1): TripFormValues {
  return { tripType, legs, passengers };
}

/** The same values with some fields of one flight replaced (no trip rules applied). */
function withLegFields(
  values: TripFormValues,
  legIndex: number,
  fields: Partial<LegFormValues>,
): TripFormValues {
  return {
    ...values,
    legs: values.legs.map((leg, index) => (index === legIndex ? { ...leg, ...fields } : leg)),
  };
}

/** The values after each edit in turn, the way the form applies them. */
function edit(values: TripFormValues, ...actions: TripFormAction[]): TripFormValues {
  return actions.reduce(tripFormReducer, values);
}

/**
 * Each flight in one line, e.g. "EWR-LHR 2026-12-01 business".
 * An airport that is not picked shows as "?", a missing day as "no day".
 */
function describeLegs(values: TripFormValues): string[] {
  return values.legs.map((leg) => {
    const from = leg.origin.airport?.code ?? "?";
    const to = leg.destination.airport?.code ?? "?";
    return `${from}-${to} ${leg.date === "" ? "no day" : leg.date} ${leg.cabin}`;
  });
}

function daysOf(values: TripFormValues): string[] {
  return values.legs.map((leg) => leg.date);
}

function keysOf(values: TripFormValues): number[] {
  return values.legs.map((leg) => leg.key);
}

// ---------------------------------------------------------------------------
// Trips used by many tests. Each one already follows the trip rules.
// ---------------------------------------------------------------------------

/** Newark to London on 1 December in business, one way, two travellers. */
const LONDON_ONE_WAY = trip(
  "one_way",
  [flight(0, { origin: EWR, destination: LHR, date: "2026-12-01", cabin: "business" })],
  2,
);

/** Newark to London and back: out on 1 December in business, back on 10 December in economy. */
const LONDON_ROUND_TRIP = trip(
  "round_trip",
  [
    flight(0, { origin: EWR, destination: LHR, date: "2026-12-01", cabin: "business" }),
    flight(1, { origin: LHR, destination: EWR, date: "2026-12-10" }),
  ],
  2,
);

/** Newark - London - Paris - Rome, four days apart, the last flight in business. */
const THREE_CITIES = trip("multi_city", [
  flight(0, { origin: EWR, destination: LHR, date: "2026-12-01" }),
  flight(1, { origin: LHR, destination: CDG, date: "2026-12-05" }),
  flight(2, { origin: CDG, destination: FCO, date: "2026-12-09", cabin: "business" }),
]);

/** A multi-city trip of five flights: the most a trip can have. */
const FIVE_FLIGHTS = trip("multi_city", [
  flight(0, { origin: EWR, destination: LHR, date: "2026-12-01" }),
  flight(1, { origin: LHR, destination: CDG, date: "2026-12-05" }),
  flight(2, { origin: CDG, destination: FCO, date: "2026-12-09" }),
  flight(3, { origin: FCO, destination: LHR, date: "2026-12-13" }),
  flight(4, { origin: LHR, destination: EWR, date: "2026-12-17" }),
]);

// ---------------------------------------------------------------------------
// The trip the form starts with
// ---------------------------------------------------------------------------

describe("EMPTY_TRIP", () => {
  it("starts as a round trip of two empty economy flights for one traveller", () => {
    expect(EMPTY_TRIP).toEqual(trip("round_trip", [flight(0), flight(1)], 1));
  });

  it("already follows the trip rules", () => {
    expect(normalizeTrip(EMPTY_TRIP)).toEqual(EMPTY_TRIP);
  });
});

// ---------------------------------------------------------------------------
// The trip rules on their own
// ---------------------------------------------------------------------------

describe("normalizeTrip", () => {
  it("leaves a trip that follows the rules as it is", () => {
    expect(normalizeTrip(LONDON_ONE_WAY)).toEqual(LONDON_ONE_WAY);
    expect(normalizeTrip(LONDON_ROUND_TRIP)).toEqual(LONDON_ROUND_TRIP);
    expect(normalizeTrip(THREE_CITIES)).toEqual(THREE_CITIES);
    expect(normalizeTrip(FIVE_FLIGHTS)).toEqual(FIVE_FLIGHTS);
  });

  it("does not change the values it is given", () => {
    const given = trip("round_trip", [
      flight(0, { origin: EWR, destination: LHR, date: "2026-12-01" }),
    ]);
    const before = structuredClone(given);

    normalizeTrip(given);

    expect(given).toEqual(before);
  });

  it("keeps the trip type and the travellers", () => {
    const next = normalizeTrip({ ...THREE_CITIES, passengers: 3 });

    expect(next.tripType).toBe("multi_city");
    expect(next.passengers).toBe(3);
  });

  describe("one way", () => {
    it("keeps only the first flight", () => {
      const next = normalizeTrip({ ...THREE_CITIES, tripType: "one_way" });

      expect(next.legs).toEqual([THREE_CITIES.legs[0]]);
    });
  });

  describe("round trip", () => {
    it("adds the flight back, a week later in the same cabin, when there is only the outbound flight", () => {
      const next = normalizeTrip({ ...LONDON_ONE_WAY, tripType: "round_trip" });

      expect(next.legs).toEqual([
        LONDON_ONE_WAY.legs[0],
        flight(1, { origin: LHR, destination: EWR, date: "2026-12-08", cabin: "business" }),
      ]);
    });

    it("turns the return flight around to fly back between the outbound airports", () => {
      const elsewhere = withLegFields(LONDON_ROUND_TRIP, 1, { origin: CDG, destination: FCO });

      expect(normalizeTrip(elsewhere).legs[1]).toEqual(LONDON_ROUND_TRIP.legs[1]);
    });

    it("keeps the return flight's own day, cabin and key", () => {
      const own = withLegFields(LONDON_ROUND_TRIP, 1, {
        key: 7,
        origin: NO_AIRPORT,
        destination: NO_AIRPORT,
        date: "2026-12-20",
        cabin: "first",
      });

      expect(normalizeTrip(own).legs[1]).toEqual(
        flight(7, { origin: LHR, destination: EWR, date: "2026-12-20", cabin: "first" }),
      );
    });

    it("gives the return flight the outbound day plus 7 days while it has no day of its own", () => {
      const noReturnDay = withLegFields(LONDON_ROUND_TRIP, 1, { date: "" });

      expect(normalizeTrip(noReturnDay).legs[1].date).toBe("2026-12-08");
    });

    it("counts the 7 days across the end of a month and a year", () => {
      const lateDecember = trip("round_trip", [flight(0, { date: "2026-12-28" }), flight(1)]);

      expect(normalizeTrip(lateDecember).legs[1].date).toBe("2027-01-04");
    });

    it("leaves the return day empty while the outbound day is empty too", () => {
      const noDays = trip("round_trip", [flight(0, { origin: EWR, destination: LHR }), flight(1)]);

      expect(normalizeTrip(noDays).legs[1].date).toBe("");
    });

    it("keeps no more than the outbound and the return flight", () => {
      const next = normalizeTrip({ ...THREE_CITIES, tripType: "round_trip" });

      expect(describeLegs(next)).toEqual([
        "EWR-LHR 2026-12-01 economy",
        "LHR-EWR 2026-12-05 economy",
      ]);
    });
  });

  describe("multi-city", () => {
    it("adds a second flight that flies back a week later when there is only one flight", () => {
      const next = normalizeTrip({ ...LONDON_ONE_WAY, tripType: "multi_city" });

      expect(next.legs).toEqual([
        LONDON_ONE_WAY.legs[0],
        flight(1, { origin: LHR, destination: EWR, date: "2026-12-08", cabin: "business" }),
      ]);
    });

    it("keeps two to five flights as they are, wherever they fly", () => {
      const anywhere = trip("multi_city", [
        flight(0, { origin: EWR, destination: LHR, date: "2026-12-01" }),
        flight(1, { origin: CDG, destination: FCO, date: "2026-12-03" }),
      ]);

      expect(normalizeTrip(anywhere)).toEqual(anywhere);
      expect(normalizeTrip(FIVE_FLIGHTS)).toEqual(FIVE_FLIGHTS);
    });

    it("keeps at most five flights: the first five", () => {
      const sixFlights = trip("multi_city", [
        ...FIVE_FLIGHTS.legs,
        flight(5, { origin: EWR, destination: CDG, date: "2026-12-21" }),
      ]);

      expect(normalizeTrip(sixFlights).legs).toEqual(FIVE_FLIGHTS.legs);
    });
  });

  describe("the order of the days", () => {
    it("moves a flight that leaves before an earlier flight to that flight's day", () => {
      const outOfOrder = trip("multi_city", [
        flight(0, { date: "2026-12-10" }),
        flight(1, { date: "2026-12-05" }),
        flight(2, { date: "2026-12-20" }),
      ]);

      expect(daysOf(normalizeTrip(outOfOrder))).toEqual(["2026-12-10", "2026-12-10", "2026-12-20"]);
    });

    it("compares with the latest earlier day, not only the flight just before", () => {
      const outOfOrder = trip("multi_city", [
        flight(0, { date: "2026-12-10" }),
        flight(1, { date: "2026-12-12" }),
        flight(2, { date: "2026-12-11" }),
      ]);

      expect(daysOf(normalizeTrip(outOfOrder))).toEqual(["2026-12-10", "2026-12-12", "2026-12-12"]);
    });

    it("leaves flights without a day alone and looks past them", () => {
      const withGap = trip("multi_city", [
        flight(0, { date: "2026-12-10" }),
        flight(1),
        flight(2, { date: "2026-12-05" }),
      ]);

      expect(daysOf(normalizeTrip(withGap))).toEqual(["2026-12-10", "", "2026-12-10"]);
    });

    it("allows two flights on the same day", () => {
      const sameDay = trip("multi_city", [
        flight(0, { date: "2026-12-10" }),
        flight(1, { date: "2026-12-10" }),
      ]);

      expect(daysOf(normalizeTrip(sameDay))).toEqual(["2026-12-10", "2026-12-10"]);
    });

    it("moves a round trip's return flight to the outbound day when it is set earlier", () => {
      const backTooEarly = withLegFields(LONDON_ROUND_TRIP, 1, { date: "2026-11-20" });

      expect(normalizeTrip(backTooEarly).legs[1].date).toBe("2026-12-01");
    });
  });
});

// ---------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------

describe("tripFormReducer", () => {
  describe("changing the trip type", () => {
    it("keeps only the first flight when switching to one way", () => {
      const next = edit(LONDON_ROUND_TRIP, { type: "tripTypeChanged", tripType: "one_way" });

      expect(next).toEqual({
        ...LONDON_ROUND_TRIP,
        tripType: "one_way",
        legs: [LONDON_ROUND_TRIP.legs[0]],
      });
    });

    it("adds the flight back, a week later in the same cabin, when switching from one way to round trip", () => {
      const next = edit(LONDON_ONE_WAY, { type: "tripTypeChanged", tripType: "round_trip" });

      expect(next.tripType).toBe("round_trip");
      expect(next.legs).toEqual([
        LONDON_ONE_WAY.legs[0],
        flight(1, { origin: LHR, destination: EWR, date: "2026-12-08", cabin: "business" }),
      ]);
    });

    it("adds a second flight that flies back a week later when switching from one way to multi-city", () => {
      const next = edit(LONDON_ONE_WAY, { type: "tripTypeChanged", tripType: "multi_city" });

      expect(next.tripType).toBe("multi_city");
      expect(next.legs).toEqual([
        LONDON_ONE_WAY.legs[0],
        flight(1, { origin: LHR, destination: EWR, date: "2026-12-08", cabin: "business" }),
      ]);
    });

    it("keeps both flights as they are when switching from round trip to multi-city", () => {
      const next = edit(LONDON_ROUND_TRIP, { type: "tripTypeChanged", tripType: "multi_city" });

      expect(next).toEqual({ ...LONDON_ROUND_TRIP, tripType: "multi_city" });
    });

    it("keeps the first two flights and turns the second one around when switching from multi-city to round trip", () => {
      const next = edit(THREE_CITIES, { type: "tripTypeChanged", tripType: "round_trip" });

      expect(next.legs).toEqual([
        THREE_CITIES.legs[0],
        flight(1, { origin: LHR, destination: EWR, date: "2026-12-05" }),
      ]);
    });
  });

  describe("the return flight of a round trip", () => {
    it("flies back between the outbound airports once they are picked", () => {
      const next = edit(
        EMPTY_TRIP,
        { type: "airportChanged", leg: 0, field: "origin", airport: NEWARK },
        { type: "airportChanged", leg: 0, field: "destination", airport: HEATHROW },
      );

      expect(next.legs[1].origin).toEqual(LHR);
      expect(next.legs[1].destination).toEqual(EWR);
    });

    it("follows the text typed into the outbound airports", () => {
      const next = edit(EMPTY_TRIP, {
        type: "airportTextChanged",
        leg: 0,
        field: "origin",
        text: "New",
      });

      expect(next.legs[1].destination).toEqual({ airport: null, text: "New" });
    });

    it("follows when the outbound airports are swapped", () => {
      const next = edit(LONDON_ROUND_TRIP, { type: "airportsSwapped", leg: 0 });

      expect(describeLegs(next)).toEqual([
        "LHR-EWR 2026-12-01 business",
        "EWR-LHR 2026-12-10 economy",
      ]);
    });

    it("follows when an outbound airport is changed", () => {
      const next = edit(LONDON_ROUND_TRIP, {
        type: "airportChanged",
        leg: 0,
        field: "destination",
        airport: CHARLES_DE_GAULLE,
      });

      expect(describeLegs(next)).toEqual([
        "EWR-CDG 2026-12-01 business",
        "CDG-EWR 2026-12-10 economy",
      ]);
    });

    it("cannot be pointed anywhere else: edits to its own airports are undone", () => {
      const picked = edit(LONDON_ROUND_TRIP, {
        type: "airportChanged",
        leg: 1,
        field: "origin",
        airport: CHARLES_DE_GAULLE,
      });
      const swapped = edit(LONDON_ROUND_TRIP, { type: "airportsSwapped", leg: 1 });

      expect(picked).toEqual(LONDON_ROUND_TRIP);
      expect(swapped).toEqual(LONDON_ROUND_TRIP);
    });

    it("gets a day a week after the outbound day once that day is chosen", () => {
      const next = edit(EMPTY_TRIP, { type: "dateChanged", leg: 0, date: "2026-12-01" });

      expect(daysOf(next)).toEqual(["2026-12-01", "2026-12-08"]);
    });

    it("keeps its own day when the outbound day changes", () => {
      const next = edit(LONDON_ROUND_TRIP, { type: "dateChanged", leg: 0, date: "2026-12-03" });

      expect(daysOf(next)).toEqual(["2026-12-03", "2026-12-10"]);
    });

    it("keeps the day it was given once it has one, even when the outbound day changes again", () => {
      const next = edit(
        EMPTY_TRIP,
        { type: "dateChanged", leg: 0, date: "2026-12-01" },
        { type: "dateChanged", leg: 0, date: "2026-12-03" },
      );

      expect(daysOf(next)).toEqual(["2026-12-03", "2026-12-08"]);
    });

    it("moves to the outbound day when the outbound day moves past it", () => {
      const next = edit(LONDON_ROUND_TRIP, { type: "dateChanged", leg: 0, date: "2026-12-15" });

      expect(daysOf(next)).toEqual(["2026-12-15", "2026-12-15"]);
    });

    it("gets the outbound day plus 7 days again when its own day is cleared", () => {
      const next = edit(LONDON_ROUND_TRIP, { type: "dateChanged", leg: 1, date: "" });

      expect(next.legs[1].date).toBe("2026-12-08");
    });

    it("keeps its own cabin when the outbound cabin changes, and can have a cabin of its own", () => {
      const outboundFirst = edit(LONDON_ROUND_TRIP, {
        type: "cabinChanged",
        leg: 0,
        cabin: "first",
      });
      const returnPremium = edit(LONDON_ROUND_TRIP, {
        type: "cabinChanged",
        leg: 1,
        cabin: "premium_economy",
      });

      expect(outboundFirst.legs.map((leg) => leg.cabin)).toEqual(["first", "economy"]);
      expect(returnPremium.legs.map((leg) => leg.cabin)).toEqual(["business", "premium_economy"]);
    });
  });

  describe("adding a flight", () => {
    it("leaves from where the last flight landed and flies back to where the trip started, 4 days later in the same cabin", () => {
      const twoCities = trip("multi_city", [
        flight(0, { origin: EWR, destination: LHR, date: "2026-12-01" }),
        flight(1, { origin: LHR, destination: CDG, date: "2026-12-05", cabin: "business" }),
      ]);

      const next = edit(twoCities, { type: "legAdded" });

      expect(next.legs).toEqual([
        ...twoCities.legs,
        flight(2, { origin: CDG, destination: EWR, date: "2026-12-09", cabin: "business" }),
      ]);
    });

    it("leaves To empty when the trip is already back where it started", () => {
      const backHome = trip("multi_city", [
        flight(0, { origin: EWR, destination: LHR, date: "2026-12-01" }),
        flight(1, { origin: LHR, destination: EWR, date: "2026-12-08" }),
      ]);

      const next = edit(backHome, { type: "legAdded" });

      expect(next.legs[2]).toEqual(
        flight(2, { origin: EWR, destination: NO_AIRPORT, date: "2026-12-12" }),
      );
    });

    it("leaves To empty while the trip's first From is empty", () => {
      const noStart = trip("multi_city", [
        flight(0, { destination: LHR }),
        flight(1, { origin: LHR, destination: CDG }),
      ]);

      const next = edit(noStart, { type: "legAdded" });

      expect(next.legs[2].origin).toEqual(CDG);
      expect(next.legs[2].destination).toEqual(NO_AIRPORT);
    });

    it("leaves the day empty when the last flight has no day", () => {
      const noLastDay = withLegFields(THREE_CITIES, 2, { date: "" });

      const next = edit(noLastDay, { type: "legAdded" });

      expect(next.legs[3].date).toBe("");
    });

    it("gives the new flight a key that no other flight has, also after a flight was removed", () => {
      const next = edit(FIVE_FLIGHTS, { type: "legRemoved", leg: 1 }, { type: "legAdded" });

      const keys = keysOf(next);
      expect(keys.slice(0, 4)).toEqual([0, 2, 3, 4]);
      expect(new Set(keys).size).toBe(5);
    });

    it("adds up to five flights, then nothing more", () => {
      const next = edit(
        THREE_CITIES,
        { type: "legAdded" },
        { type: "legAdded" },
        { type: "legAdded" },
      );

      expect(next.legs).toHaveLength(5);
      expect(edit(FIVE_FLIGHTS, { type: "legAdded" })).toEqual(FIVE_FLIGHTS);
    });

    it("is ignored on one-way and round trips", () => {
      expect(edit(LONDON_ONE_WAY, { type: "legAdded" })).toEqual(LONDON_ONE_WAY);
      expect(edit(LONDON_ROUND_TRIP, { type: "legAdded" })).toEqual(LONDON_ROUND_TRIP);
    });
  });

  describe("removing a flight", () => {
    it("removes that flight, and the other flights keep their keys and fields", () => {
      const next = edit(THREE_CITIES, { type: "legRemoved", leg: 1 });

      expect(next.legs).toEqual([THREE_CITIES.legs[0], THREE_CITIES.legs[2]]);
      expect(keysOf(next)).toEqual([0, 2]);
    });

    it("can remove the first and the last flight", () => {
      expect(keysOf(edit(FIVE_FLIGHTS, { type: "legRemoved", leg: 0 }))).toEqual([1, 2, 3, 4]);
      expect(keysOf(edit(FIVE_FLIGHTS, { type: "legRemoved", leg: 4 }))).toEqual([0, 1, 2, 3]);
    });

    it("keeps at least two flights on a multi-city trip", () => {
      const twoCities = trip("multi_city", THREE_CITIES.legs.slice(0, 2));

      expect(edit(twoCities, { type: "legRemoved", leg: 1 })).toEqual(twoCities);
    });

    it("is ignored on one-way and round trips", () => {
      expect(edit(LONDON_ONE_WAY, { type: "legRemoved", leg: 0 })).toEqual(LONDON_ONE_WAY);
      expect(edit(LONDON_ROUND_TRIP, { type: "legRemoved", leg: 1 })).toEqual(LONDON_ROUND_TRIP);
    });
  });

  describe("the airport fields", () => {
    it("keeps the picked airport when only the text changes", () => {
      const next = edit(THREE_CITIES, {
        type: "airportTextChanged",
        leg: 1,
        field: "destination",
        text: "Paris (CD",
      });

      expect(next.legs[1]).toEqual({
        ...THREE_CITIES.legs[1],
        destination: { airport: CHARLES_DE_GAULLE, text: "Paris (CD" },
      });
    });

    it("keeps the typed text when the pick is dropped", () => {
      const next = edit(
        THREE_CITIES,
        { type: "airportTextChanged", leg: 1, field: "destination", text: "Pari" },
        { type: "airportChanged", leg: 1, field: "destination", airport: null },
      );

      expect(next.legs[1].destination).toEqual({ airport: null, text: "Pari" });
    });

    it("shows the label of a picked airport", () => {
      const next = edit(THREE_CITIES, {
        type: "airportChanged",
        leg: 2,
        field: "destination",
        airport: NEWARK,
      });

      expect(next.legs[2].destination).toEqual({ airport: NEWARK, text: "Newark (EWR)" });
    });

    it("changes only the flight and the field it is about", () => {
      const next = edit(THREE_CITIES, {
        type: "airportChanged",
        leg: 1,
        field: "origin",
        airport: NEWARK,
      });

      expect(describeLegs(next)).toEqual([
        "EWR-LHR 2026-12-01 economy",
        "EWR-CDG 2026-12-05 economy",
        "CDG-FCO 2026-12-09 business",
      ]);
    });

    it("swaps From and To of one flight, typed text included", () => {
      const halfTyped = withLegFields(THREE_CITIES, 0, {
        destination: { airport: null, text: "Lon" },
      });

      const next = edit(halfTyped, { type: "airportsSwapped", leg: 0 });

      expect(next.legs[0].origin).toEqual({ airport: null, text: "Lon" });
      expect(next.legs[0].destination).toEqual(EWR);
      expect(next.legs.slice(1)).toEqual(THREE_CITIES.legs.slice(1));
    });
  });

  describe("days, cabins, travellers and filling the form", () => {
    it("changes the day of one flight", () => {
      const next = edit(THREE_CITIES, { type: "dateChanged", leg: 2, date: "2026-12-20" });

      expect(daysOf(next)).toEqual(["2026-12-01", "2026-12-05", "2026-12-20"]);
    });

    it("moves later flights to a changed day they would otherwise leave before", () => {
      const next = edit(THREE_CITIES, { type: "dateChanged", leg: 0, date: "2026-12-07" });

      expect(daysOf(next)).toEqual(["2026-12-07", "2026-12-07", "2026-12-09"]);
    });

    it("moves a flight to the earlier flight's day when it is set before it", () => {
      const next = edit(THREE_CITIES, { type: "dateChanged", leg: 2, date: "2026-12-03" });

      expect(daysOf(next)).toEqual(["2026-12-01", "2026-12-05", "2026-12-05"]);
    });

    it("lets the day of a multi-city flight be cleared", () => {
      const next = edit(THREE_CITIES, { type: "dateChanged", leg: 1, date: "" });

      expect(daysOf(next)).toEqual(["2026-12-01", "", "2026-12-09"]);
    });

    it("changes the cabin of one flight", () => {
      const next = edit(THREE_CITIES, { type: "cabinChanged", leg: 1, cabin: "premium_economy" });

      expect(next.legs.map((leg) => leg.cabin)).toEqual(["economy", "premium_economy", "business"]);
    });

    it("changes the number of travellers", () => {
      const next = edit(THREE_CITIES, { type: "passengersChanged", passengers: 4 });

      expect(next).toEqual({ ...THREE_CITIES, passengers: 4 });
    });

    it("replaces every value when the form is filled", () => {
      expect(edit(EMPTY_TRIP, { type: "filled", values: THREE_CITIES })).toEqual(THREE_CITIES);
    });

    it("applies the trip rules to the values the form is filled with", () => {
      const onlyOutbound = trip("round_trip", LONDON_ONE_WAY.legs, 2);

      const next = edit(EMPTY_TRIP, { type: "filled", values: onlyOutbound });

      expect(describeLegs(next)).toEqual([
        "EWR-LHR 2026-12-01 business",
        "LHR-EWR 2026-12-08 business",
      ]);
    });
  });
});

// ---------------------------------------------------------------------------
// What the form offers
// ---------------------------------------------------------------------------

describe("canAddLeg", () => {
  it("is true for a multi-city trip below five flights", () => {
    expect(canAddLeg(THREE_CITIES)).toBe(true);
    expect(canAddLeg({ ...THREE_CITIES, legs: THREE_CITIES.legs.slice(0, 2) })).toBe(true);
  });

  it("is false for a multi-city trip of five flights", () => {
    expect(canAddLeg(FIVE_FLIGHTS)).toBe(false);
  });

  it("is false for one-way and round trips", () => {
    expect(canAddLeg(LONDON_ONE_WAY)).toBe(false);
    expect(canAddLeg(LONDON_ROUND_TRIP)).toBe(false);
  });
});

describe("canRemoveLeg", () => {
  it("is true for a multi-city trip of more than two flights", () => {
    expect(canRemoveLeg(THREE_CITIES)).toBe(true);
    expect(canRemoveLeg(FIVE_FLIGHTS)).toBe(true);
  });

  it("is false for a multi-city trip of two flights", () => {
    expect(canRemoveLeg({ ...THREE_CITIES, legs: THREE_CITIES.legs.slice(0, 2) })).toBe(false);
  });

  it("is false for one-way and round trips", () => {
    expect(canRemoveLeg(LONDON_ONE_WAY)).toBe(false);
    expect(canRemoveLeg(LONDON_ROUND_TRIP)).toBe(false);
  });
});

describe("earliestDayForLeg", () => {
  it("is today for the first flight", () => {
    expect(earliestDayForLeg(THREE_CITIES, 0, TODAY)).toBe(TODAY);
  });

  it("is the latest day of the flights before", () => {
    expect(earliestDayForLeg(THREE_CITIES, 1, TODAY)).toBe("2026-12-01");
    expect(earliestDayForLeg(THREE_CITIES, 2, TODAY)).toBe("2026-12-05");
  });

  it("looks past earlier flights that have no day", () => {
    const withGap = withLegFields(THREE_CITIES, 1, { date: "" });

    expect(earliestDayForLeg(withGap, 2, TODAY)).toBe("2026-12-01");
  });

  it("is today while no earlier flight has a day", () => {
    expect(earliestDayForLeg(EMPTY_TRIP, 1, TODAY)).toBe(TODAY);
  });

  it("is today when the earlier days are in the past", () => {
    const pastStart = withLegFields(THREE_CITIES, 0, { date: "2026-11-01" });

    expect(earliestDayForLeg(pastStart, 1, TODAY)).toBe(TODAY);
  });
});

// ---------------------------------------------------------------------------
// Is the trip complete?
// ---------------------------------------------------------------------------

describe("checkTrip", () => {
  it("returns the query of a complete one-way trip", () => {
    expect(checkTrip(LONDON_ONE_WAY, TODAY)).toEqual({
      query: {
        tripType: "one_way",
        legs: [{ origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "business" }],
        passengers: 2,
      },
      errors: {},
    });
  });

  it("returns the query of a complete round trip", () => {
    expect(checkTrip(LONDON_ROUND_TRIP, TODAY)).toEqual({
      query: {
        tripType: "round_trip",
        legs: [
          { origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "business" },
          { origin: "LHR", destination: "EWR", date: "2026-12-10", cabin: "economy" },
        ],
        passengers: 2,
      },
      errors: {},
    });
  });

  it("returns the query of a complete multi-city trip, flights in order", () => {
    expect(checkTrip(THREE_CITIES, TODAY)).toEqual({
      query: {
        tripType: "multi_city",
        legs: [
          { origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "economy" },
          { origin: "LHR", destination: "CDG", date: "2026-12-05", cabin: "economy" },
          { origin: "CDG", destination: "FCO", date: "2026-12-09", cabin: "business" },
        ],
        passengers: 1,
      },
      errors: {},
    });
  });

  it("names every field of the empty form that needs a value, flight by flight", () => {
    const check = checkTrip(EMPTY_TRIP, TODAY);

    expect(check.query).toBeNull();
    expect(check.errors).toEqual({
      "legs.0.origin": "airport",
      "legs.0.destination": "airport",
      "legs.0.date": "date",
      "legs.1.origin": "airport",
      "legs.1.destination": "airport",
      "legs.1.date": "date",
    });
  });

  it("names only the field that is missing on a later flight", () => {
    const noLastDay = withLegFields(THREE_CITIES, 2, { date: "" });

    expect(checkTrip(noLastDay, TODAY)).toEqual({ query: null, errors: { "legs.2.date": "date" } });
  });

  it("does not accept airport text that was never picked from the list", () => {
    const typedOnly = withLegFields(THREE_CITIES, 1, {
      destination: { airport: null, text: "CDG" },
    });

    expect(checkTrip(typedOnly, TODAY).errors).toEqual({ "legs.1.destination": "airport" });
  });

  it("refuses a day before today and accepts today", () => {
    const yesterday = withLegFields(LONDON_ROUND_TRIP, 0, { date: "2026-11-12" });
    const today = withLegFields(LONDON_ROUND_TRIP, 0, { date: TODAY });

    expect(checkTrip(yesterday, TODAY).errors).toEqual({ "legs.0.date": "datePast" });
    expect(checkTrip(today, TODAY).query).not.toBeNull();
  });

  it("reports the same airport twice under To of that flight", () => {
    const sameAirport = withLegFields(THREE_CITIES, 1, { destination: LHR });

    expect(checkTrip(sameAirport, TODAY).errors).toEqual({ "legs.1.destination": "sameAirport" });
  });

  it("refuses a number of travellers outside 1 to 9", () => {
    expect(checkTrip({ ...THREE_CITIES, passengers: 0 }, TODAY).errors).toEqual({
      passengers: "passengers",
    });
    expect(checkTrip({ ...THREE_CITIES, passengers: 10 }, TODAY).errors).toEqual({
      passengers: "passengers",
    });
    expect(checkTrip({ ...THREE_CITIES, passengers: 9 }, TODAY).query).not.toBeNull();
  });
});

describe("firstTripError", () => {
  it("is null when there are no mistakes", () => {
    expect(firstTripError({}, 3)).toBeNull();
  });

  it("finds the first mistake flight by flight", () => {
    const errors = { "legs.1.origin": "airport", "legs.0.date": "date" } as const;

    expect(firstTripError(errors, 2)).toEqual({ legIndex: 0, field: "date", message: "date" });
  });

  it("follows the order of the fields within a flight: From, To, day, cabin", () => {
    const errors = {
      "legs.0.cabin": "required",
      "legs.0.date": "datePast",
      "legs.0.destination": "sameAirport",
    } as const;

    expect(firstTripError(errors, 1)).toEqual({
      legIndex: 0,
      field: "destination",
      message: "sameAirport",
    });
    expect(firstTripError({ ...errors, "legs.0.origin": "airport" }, 1)).toEqual({
      legIndex: 0,
      field: "origin",
      message: "airport",
    });
    expect(firstTripError({ "legs.0.cabin": "required" }, 1)).toEqual({
      legIndex: 0,
      field: "cabin",
      message: "required",
    });
  });

  it("names the travellers only after every flight", () => {
    expect(firstTripError({ passengers: "passengers", "legs.2.date": "dateOrder" }, 3)).toEqual({
      legIndex: 2,
      field: "date",
      message: "dateOrder",
    });
    expect(firstTripError({ passengers: "passengers" }, 3)).toEqual({
      legIndex: null,
      field: "passengers",
      message: "passengers",
    });
  });

  it("reports a mistake about the trip as a whole last, without a field", () => {
    expect(firstTripError({ legs: "legs", passengers: "passengers" }, 2)).toEqual({
      legIndex: null,
      field: "passengers",
      message: "passengers",
    });
    expect(firstTripError({ legs: "legs" }, 2)).toEqual({
      legIndex: null,
      field: null,
      message: "legs",
    });
  });

  it("points at the first empty field of the empty form", () => {
    const { errors } = checkTrip(EMPTY_TRIP, TODAY);

    expect(firstTripError(errors, EMPTY_TRIP.legs.length)).toEqual({
      legIndex: 0,
      field: "origin",
      message: "airport",
    });
  });
});

// ---------------------------------------------------------------------------
// Putting an earlier search back into the form
// ---------------------------------------------------------------------------

describe("tripFromSearch", () => {
  it("puts a one-way search back, with the airports picked and labelled", () => {
    const search = makeSearch({ passengers: 2 });

    expect(tripFromSearch(search, AIRPORTS)).toEqual(LONDON_ONE_WAY);
  });

  it("puts a round trip back with the return flight's own day and cabin", () => {
    const search = makeSearch({
      tripType: "round_trip",
      legs: [
        { origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "business" },
        { origin: "LHR", destination: "EWR", date: "2026-12-10", cabin: "economy" },
      ],
      passengers: 2,
    });

    expect(tripFromSearch(search, AIRPORTS)).toEqual(LONDON_ROUND_TRIP);
  });

  it("puts every flight of a multi-city search back, each with its own key", () => {
    const search = makeSearch({
      tripType: "multi_city",
      legs: [
        { origin: "EWR", destination: "LHR", date: "2026-12-01", cabin: "economy" },
        { origin: "LHR", destination: "CDG", date: "2026-12-05", cabin: "economy" },
        { origin: "CDG", destination: "FCO", date: "2026-12-09", cabin: "business" },
      ],
    });

    expect(tripFromSearch(search, AIRPORTS)).toEqual(THREE_CITIES);
  });

  it("shows an unknown airport code as typed text without an airport", () => {
    const search = makeSearch({
      legs: [{ origin: "ZZZ", destination: "LHR", date: "2026-12-01", cabin: "business" }],
    });

    const values = tripFromSearch(search, AIRPORTS);

    expect(values.legs[0].origin).toEqual({ airport: null, text: "ZZZ" });
    expect(values.legs[0].destination).toEqual(LHR);
  });

  it("shows every code as typed text while the airport list is empty", () => {
    const values = tripFromSearch(makeSearch(), []);

    expect(values.legs[0].origin).toEqual({ airport: null, text: "EWR" });
    expect(values.legs[0].destination).toEqual({ airport: null, text: "LHR" });
  });

  it("applies the trip rules to the search it puts back", () => {
    const search = makeSearch({
      tripType: "multi_city",
      legs: [
        { origin: "EWR", destination: "LHR", date: "2026-12-10", cabin: "economy" },
        { origin: "LHR", destination: "CDG", date: "2026-12-05", cabin: "economy" },
      ],
    });

    expect(daysOf(tripFromSearch(search, AIRPORTS))).toEqual(["2026-12-10", "2026-12-10"]);
  });
});
