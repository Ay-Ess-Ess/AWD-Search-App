import { describe, expect, it } from "vitest";
import type { Airport } from "@/core/airports";
import { makeSearch } from "@/core/test-fixtures";
import {
  checkTrip,
  EMPTY_TRIP,
  tripFormReducer,
  tripFromSearch,
  type TripFormValues,
} from "./trip-form-state";

const TODAY = "2026-11-13";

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

const AIRPORTS = [NEWARK, HEATHROW];

const COMPLETE_TRIP: TripFormValues = {
  origin: { airport: NEWARK, text: "Newark (EWR)" },
  destination: { airport: HEATHROW, text: "London (LHR)" },
  date: "2026-12-01",
  cabin: "business",
  passengers: 2,
};

describe("tripFormReducer", () => {
  it("keeps the picked airport when only the text changes", () => {
    const next = tripFormReducer(COMPLETE_TRIP, {
      type: "airportTextChanged",
      field: "origin",
      text: "Newark (EW",
    });

    expect(next.origin).toEqual({ airport: NEWARK, text: "Newark (EW" });
    expect(next.destination).toBe(COMPLETE_TRIP.destination);
  });

  it("keeps the typed text when the pick is dropped", () => {
    const typed = tripFormReducer(COMPLETE_TRIP, {
      type: "airportTextChanged",
      field: "destination",
      text: "Lond",
    });
    const next = tripFormReducer(typed, {
      type: "airportChanged",
      field: "destination",
      airport: null,
    });

    expect(next.destination).toEqual({ airport: null, text: "Lond" });
  });

  it("shows the label of a picked airport", () => {
    const next = tripFormReducer(EMPTY_TRIP, {
      type: "airportChanged",
      field: "origin",
      airport: NEWARK,
    });

    expect(next.origin).toEqual({ airport: NEWARK, text: "Newark (EWR)" });
  });

  it("swaps From and To, typed text included", () => {
    const halfTyped: TripFormValues = {
      ...COMPLETE_TRIP,
      destination: { airport: null, text: "Lon" },
    };

    const next = tripFormReducer(halfTyped, { type: "airportsSwapped" });

    expect(next.origin).toEqual({ airport: null, text: "Lon" });
    expect(next.destination).toEqual({ airport: NEWARK, text: "Newark (EWR)" });
  });

  it("changes the date, the cabin and the passengers one at a time", () => {
    const withDate = tripFormReducer(EMPTY_TRIP, { type: "dateChanged", date: "2026-12-24" });
    const withCabin = tripFormReducer(withDate, { type: "cabinChanged", cabin: "first" });
    const next = tripFormReducer(withCabin, { type: "passengersChanged", passengers: 4 });

    expect(next).toEqual({ ...EMPTY_TRIP, date: "2026-12-24", cabin: "first", passengers: 4 });
  });

  it("replaces every value when the form is filled", () => {
    expect(tripFormReducer(EMPTY_TRIP, { type: "filled", values: COMPLETE_TRIP })).toBe(
      COMPLETE_TRIP,
    );
  });
});

describe("checkTrip", () => {
  it("returns the query of a complete trip", () => {
    expect(checkTrip(COMPLETE_TRIP, TODAY)).toEqual({
      query: {
        origin: "EWR",
        destination: "LHR",
        date: "2026-12-01",
        cabin: "business",
        passengers: 2,
      },
      errors: {},
    });
  });

  it("names every field of an empty form that needs a value", () => {
    const check = checkTrip(EMPTY_TRIP, TODAY);

    expect(check.query).toBeNull();
    expect(check.errors).toEqual({ origin: "airport", destination: "airport", date: "date" });
  });

  it("does not accept airport text that was never matched to an airport", () => {
    const typedOnly: TripFormValues = { ...COMPLETE_TRIP, origin: { airport: null, text: "EWR" } };

    expect(checkTrip(typedOnly, TODAY).errors).toEqual({ origin: "airport" });
  });

  it("refuses a date before today and accepts today", () => {
    expect(checkTrip({ ...COMPLETE_TRIP, date: "2026-11-12" }, TODAY).errors).toEqual({
      date: "datePast",
    });
    expect(checkTrip({ ...COMPLETE_TRIP, date: TODAY }, TODAY).query).not.toBeNull();
  });

  it("reports the same airport twice under To", () => {
    const sameAirport: TripFormValues = { ...COMPLETE_TRIP, destination: COMPLETE_TRIP.origin };

    expect(checkTrip(sameAirport, TODAY).errors).toEqual({ destination: "sameAirport" });
  });
});

describe("tripFromSearch", () => {
  it("looks the airports up and copies the other values", () => {
    const search = makeSearch({
      origin: "EWR",
      destination: "LHR",
      date: "2026-12-01",
      cabin: "business",
      passengers: 2,
    });

    expect(tripFromSearch(search, AIRPORTS)).toEqual(COMPLETE_TRIP);
  });

  it("shows an unknown airport code as typed text", () => {
    const search = makeSearch({ origin: "ZZZ" });

    expect(tripFromSearch(search, AIRPORTS).origin).toEqual({ airport: null, text: "ZZZ" });
  });
});
