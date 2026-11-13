/**
 * The values of the trip form on the Search page and the pure rules around
 * them: how each kind of edit changes the values, whether the trip is
 * complete, and how an earlier search is put back into the form.
 *
 * No React in here, so every rule can be unit tested.
 */
import { airportLabel, findAirport, type Airport } from "@/core/airports";
import type { Cabin, IsoDate, Search, SearchQuery } from "@/core/types";
import { fieldErrors, searchQuerySchema, type ValidationMessageKey } from "@/core/validation";

/** One airport field: the text in the input and the airport it stands for. */
export interface AirportChoice {
  /** The airport picked from the list, or null while the text is only typed. */
  airport: Airport | null;
  /** What the input shows: a label such as "Newark (EWR)" or a half-typed word. */
  text: string;
}

export interface TripFormValues {
  origin: AirportChoice;
  destination: AirportChoice;
  /** "YYYY-MM-DD", or "" while no date is chosen. */
  date: string;
  cabin: Cabin;
  passengers: number;
}

export type AirportFieldName = "origin" | "destination";

/** In the order the fields appear on screen. */
export const TRIP_FIELDS = ["origin", "destination", "date", "cabin", "passengers"] as const;
export type TripFieldName = (typeof TRIP_FIELDS)[number];

/** The message key of each field that is not valid. A valid field has no entry. */
export type TripFieldErrors = Partial<Record<TripFieldName, ValidationMessageKey>>;

export const EMPTY_TRIP: TripFormValues = {
  origin: { airport: null, text: "" },
  destination: { airport: null, text: "" },
  date: "",
  cabin: "economy",
  passengers: 1,
};

// ---------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------

export type TripFormAction =
  /** A keystroke in From or To. */
  | { type: "airportTextChanged"; field: AirportFieldName; text: string }
  /** An airport was picked from the list, or (null) the pick was dropped. */
  | { type: "airportChanged"; field: AirportFieldName; airport: Airport | null }
  | { type: "airportsSwapped" }
  | { type: "dateChanged"; date: string }
  | { type: "cabinChanged"; cabin: Cabin }
  | { type: "passengersChanged"; passengers: number }
  /** Every value is replaced at once ("Fill the form" on a recent search). */
  | { type: "filled"; values: TripFormValues };

function withAirportChoice(
  values: TripFormValues,
  field: AirportFieldName,
  choice: AirportChoice,
): TripFormValues {
  return field === "origin" ? { ...values, origin: choice } : { ...values, destination: choice };
}

/**
 * Applies one edit to the form values.
 *
 * A reducer is used because the airport picker reports two things in a row
 * for one keystroke (the new text, then "the picked airport no longer
 * matches"). Each edit is applied to the result of the one before it, so
 * neither of them can overwrite the other.
 */
export function tripFormReducer(values: TripFormValues, action: TripFormAction): TripFormValues {
  switch (action.type) {
    case "airportTextChanged":
      return withAirportChoice(values, action.field, {
        airport: values[action.field].airport,
        text: action.text,
      });

    case "airportChanged": {
      // Dropping the pick keeps the text: the person is still typing it.
      const text =
        action.airport === null ? values[action.field].text : airportLabel(action.airport);
      return withAirportChoice(values, action.field, { airport: action.airport, text });
    }

    case "airportsSwapped":
      return { ...values, origin: values.destination, destination: values.origin };

    case "dateChanged":
      return { ...values, date: action.date };

    case "cabinChanged":
      return { ...values, cabin: action.cabin };

    case "passengersChanged":
      return { ...values, passengers: action.passengers };

    case "filled":
      return action.values;
  }
}

// ---------------------------------------------------------------------------
// Is the trip complete?
// ---------------------------------------------------------------------------

export interface TripCheck {
  /** The trip as the airline link and the data source need it, or null while a field is not valid. */
  query: SearchQuery | null;
  errors: TripFieldErrors;
}

/**
 * Checks the form with the same schema the API will use.
 * `today` is the viewer's current day, e.g. "2026-11-13".
 */
export function checkTrip(values: TripFormValues, today: IsoDate): TripCheck {
  const result = searchQuerySchema(today).safeParse({
    // Only an airport picked from the list counts. Typed text that was never
    // matched to an airport is sent as "", which the schema refuses.
    origin: values.origin.airport?.code ?? "",
    destination: values.destination.airport?.code ?? "",
    date: values.date,
    cabin: values.cabin,
    passengers: values.passengers,
  });
  if (result.success) return { query: result.data, errors: {} };

  const messages = fieldErrors(result.error);
  const errors: TripFieldErrors = {};
  for (const field of TRIP_FIELDS) {
    if (field in messages) errors[field] = messages[field];
  }
  return { query: null, errors };
}

// ---------------------------------------------------------------------------
// Putting an earlier search back into the form
// ---------------------------------------------------------------------------

function airportChoiceForCode(code: string, airports: readonly Airport[]): AirportChoice {
  const airport = findAirport(airports, code);
  // An unknown code (or an airport list that has not loaded yet) is shown as
  // typed text, so the person sees it and can pick the airport from the list.
  if (airport === null) return { airport: null, text: code };
  return { airport, text: airportLabel(airport) };
}

/** The form values that repeat an earlier search. */
export function tripFromSearch(search: Search, airports: readonly Airport[]): TripFormValues {
  return {
    origin: airportChoiceForCode(search.origin, airports),
    destination: airportChoiceForCode(search.destination, airports),
    date: search.date,
    cabin: search.cabin,
    passengers: search.passengers,
  };
}
