/**
 * The values of the trip form on the Search page and the pure rules around
 * them: the trip type and its flights, how each kind of edit changes the
 * values (the design's rules for round trips and added flights included),
 * whether the trip is complete, and how an earlier search is put back into
 * the form.
 *
 * No React in here, so every rule can be unit tested.
 */
import { airportLabel, findAirport, metroAirport, type Airport } from "@/core/airports";
import { addDays } from "@/core/format";
import { LEG_COUNT_LIMITS } from "@/core/trips";
import type { Cabin, IsoDate, Search, SearchQuery, TripType } from "@/core/types";
import { fieldErrors, searchQuerySchema, type ValidationMessageKey } from "@/core/validation";

/** One airport field: the text in the input and the airport it stands for. */
export interface AirportChoice {
  /** The airport picked from the list, or null while the text is only typed. */
  airport: Airport | null;
  /** What the input shows: a label such as "Newark (EWR)" or a half-typed word. */
  text: string;
}

/** The fields of one flight. */
export interface LegFormValues {
  /**
   * Stays the same while the flight is in the form, so removing a flight in
   * the middle does not hand its fields (an open list, typed text) to the next.
   */
  key: number;
  origin: AirportChoice;
  destination: AirportChoice;
  /** "YYYY-MM-DD", or "" while no date is chosen. */
  date: IsoDate | "";
  cabin: Cabin;
}

export interface TripFormValues {
  tripType: TripType;
  /** Always at least one flight, and as many as the trip type has (see `normalizeTrip`). */
  legs: LegFormValues[];
  passengers: number;
}

export type AirportFieldName = "origin" | "destination";

/** The fields of a flight, in the order they appear on screen. */
export const LEG_FIELDS = ["origin", "destination", "date", "cabin"] as const;
export type LegFieldName = (typeof LEG_FIELDS)[number];

/**
 * The message key of each field that is not valid, by the field's path:
 * "legs.0.origin", "legs.1.date", "passengers". A valid field has no entry.
 */
export type TripFieldErrors = Readonly<Partial<Record<string, ValidationMessageKey>>>;

/** The path of a flight's field in `TripFieldErrors`, e.g. "legs.1.date". */
export function legFieldPath(legIndex: number, field: LegFieldName): string {
  return `legs.${legIndex}.${field}`;
}

/** The trip type the form starts with, as in the design. */
export const DEFAULT_TRIP_TYPE: TripType = "round_trip";

/** A return day filled in for the person is this many days after the outbound day. */
export const RETURN_AFTER_DAYS = 7;

/** An added flight starts this many days after the flight before it. */
export const NEXT_LEG_AFTER_DAYS = 4;

const EMPTY_AIRPORT: AirportChoice = { airport: null, text: "" };

function emptyLeg(key: number): LegFormValues {
  return { key, origin: EMPTY_AIRPORT, destination: EMPTY_AIRPORT, date: "", cabin: "economy" };
}

function nextKey(legs: readonly LegFormValues[]): number {
  return legs.reduce((highest, leg) => Math.max(highest, leg.key), -1) + 1;
}

/** The day `days` after `date`, or "" while there is no date. */
function daysLater(date: IsoDate | "", days: number): IsoDate | "" {
  return date === "" ? "" : addDays(date, days);
}

// ---------------------------------------------------------------------------
// The rules that keep the flights in line with the trip type
// ---------------------------------------------------------------------------

/**
 * The flight back from `outbound`. It keeps the day and the cabin of the
 * current return flight; without a day of its own it flies a week later.
 */
function flightBack(
  outbound: LegFormValues,
  current: LegFormValues | undefined,
  key: number,
): LegFormValues {
  return {
    key: current?.key ?? key,
    origin: outbound.destination,
    destination: outbound.origin,
    date:
      current !== undefined && current.date !== ""
        ? current.date
        : daysLater(outbound.date, RETURN_AFTER_DAYS),
    cabin: current?.cabin ?? outbound.cabin,
  };
}

function legsForTripType(tripType: TripType, legs: readonly LegFormValues[]): LegFormValues[] {
  const [first = emptyLeg(0), second] = legs;
  switch (tripType) {
    case "one_way":
      return [first];
    case "round_trip":
      return [first, flightBack(first, second, nextKey(legs))];
    case "multi_city":
      // A multi-city trip has two flights at least; the second one starts as the flight back.
      if (legs.length < LEG_COUNT_LIMITS.multi_city.min) {
        return [first, flightBack(first, undefined, nextKey(legs))];
      }
      return legs.slice(0, LEG_COUNT_LIMITS.multi_city.max);
  }
}

/** Moves every flight that would leave before an earlier flight to that flight's day. */
function inDateOrder(legs: readonly LegFormValues[]): LegFormValues[] {
  let latestDay: IsoDate | "" = "";
  return legs.map((leg) => {
    if (leg.date === "") return leg;
    // Days written as "YYYY-MM-DD" sort correctly as plain text.
    if (latestDay !== "" && leg.date < latestDay) return { ...leg, date: latestDay };
    latestDay = leg.date;
    return leg;
  });
}

/**
 * Brings the flights in line with the trip type. It runs after every edit,
 * and follows the design:
 * - a one-way trip keeps only the first flight;
 * - the return flight of a round trip flies back between the outbound
 *   airports, a week after the outbound day until a day is chosen for it;
 * - a multi-city trip has at least two flights and at most five;
 * - no flight leaves before the flight before it: it moves to that day.
 */
export function normalizeTrip(values: TripFormValues): TripFormValues {
  return { ...values, legs: inDateOrder(legsForTripType(values.tripType, values.legs)) };
}

export const EMPTY_TRIP: TripFormValues = normalizeTrip({
  tripType: DEFAULT_TRIP_TYPE,
  legs: [emptyLeg(0)],
  passengers: 1,
});

/** True when one more flight can be added: multi-city trips only, up to the limit. */
export function canAddLeg(values: TripFormValues): boolean {
  return values.tripType === "multi_city" && values.legs.length < LEG_COUNT_LIMITS.multi_city.max;
}

/** True when flights can be removed: multi-city trips with more than two flights. */
export function canRemoveLeg(values: TripFormValues): boolean {
  return values.tripType === "multi_city" && values.legs.length > LEG_COUNT_LIMITS.multi_city.min;
}

/** The first day a flight can be chosen for: today, or the latest day of the flights before it. */
export function earliestDayForLeg(
  values: TripFormValues,
  legIndex: number,
  today: IsoDate,
): IsoDate {
  let earliest = today;
  for (const leg of values.legs.slice(0, legIndex)) {
    if (leg.date !== "" && leg.date > earliest) earliest = leg.date;
  }
  return earliest;
}

// ---------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------

export type TripFormAction =
  | { type: "tripTypeChanged"; tripType: TripType }
  /** A keystroke in From or To of flight number `leg` (counted from 0). */
  | { type: "airportTextChanged"; leg: number; field: AirportFieldName; text: string }
  /** An airport was picked from the list, or (null) the pick was dropped. */
  | { type: "airportChanged"; leg: number; field: AirportFieldName; airport: Airport | null }
  | { type: "airportsSwapped"; leg: number }
  | { type: "dateChanged"; leg: number; date: IsoDate | "" }
  | { type: "cabinChanged"; leg: number; cabin: Cabin }
  /** "+ Add another flight" (multi-city). */
  | { type: "legAdded" }
  /** "× Remove" on a flight (multi-city). */
  | { type: "legRemoved"; leg: number }
  | { type: "passengersChanged"; passengers: number }
  /** Every value is replaced at once ("Fill the form" on a recent search). */
  | { type: "filled"; values: TripFormValues };

function withAirportChoice(
  leg: LegFormValues,
  field: AirportFieldName,
  choice: AirportChoice,
): LegFormValues {
  return field === "origin" ? { ...leg, origin: choice } : { ...leg, destination: choice };
}

function updateLeg(
  values: TripFormValues,
  legIndex: number,
  change: (leg: LegFormValues) => LegFormValues,
): TripFormValues {
  return {
    ...values,
    legs: values.legs.map((leg, index) => (index === legIndex ? change(leg) : leg)),
  };
}

/**
 * The new flight at the end of a multi-city trip, as in the design: it
 * leaves from where the last flight lands, flies back to where the trip
 * started (unless the trip is already back there), a few days later and in
 * the same cabin.
 */
function addLeg(values: TripFormValues): TripFormValues {
  if (!canAddLeg(values)) return values;

  const first = values.legs[0];
  const last = values.legs[values.legs.length - 1];
  const home = first.origin.airport;
  const isBackHome = home === null || last.destination.airport?.code === home.code;

  const added: LegFormValues = {
    key: nextKey(values.legs),
    origin: last.destination,
    destination: isBackHome ? EMPTY_AIRPORT : first.origin,
    date: daysLater(last.date, NEXT_LEG_AFTER_DAYS),
    cabin: last.cabin,
  };
  return { ...values, legs: [...values.legs, added] };
}

function removeLeg(values: TripFormValues, legIndex: number): TripFormValues {
  if (!canRemoveLeg(values)) return values;
  return { ...values, legs: values.legs.filter((_, index) => index !== legIndex) };
}

function applyEdit(values: TripFormValues, action: TripFormAction): TripFormValues {
  switch (action.type) {
    case "tripTypeChanged":
      return { ...values, tripType: action.tripType };

    case "airportTextChanged":
      return updateLeg(values, action.leg, (leg) =>
        withAirportChoice(leg, action.field, {
          airport: leg[action.field].airport,
          text: action.text,
        }),
      );

    case "airportChanged":
      return updateLeg(values, action.leg, (leg) => {
        // Dropping the pick keeps the text: the person is still typing it.
        const text =
          action.airport === null ? leg[action.field].text : airportLabel(action.airport);
        return withAirportChoice(leg, action.field, { airport: action.airport, text });
      });

    case "airportsSwapped":
      return updateLeg(values, action.leg, (leg) => ({
        ...leg,
        origin: leg.destination,
        destination: leg.origin,
      }));

    case "dateChanged":
      return updateLeg(values, action.leg, (leg) => ({ ...leg, date: action.date }));

    case "cabinChanged":
      return updateLeg(values, action.leg, (leg) => ({ ...leg, cabin: action.cabin }));

    case "legAdded":
      return addLeg(values);

    case "legRemoved":
      return removeLeg(values, action.leg);

    case "passengersChanged":
      return { ...values, passengers: action.passengers };

    case "filled":
      return action.values;
  }
}

/**
 * Applies one edit to the form values, then the trip-type rules.
 *
 * A reducer is used because the airport picker reports two things in a row
 * for one keystroke (the new text, then "the picked airport no longer
 * matches"). Each edit is applied to the result of the one before it, so
 * neither of them can overwrite the other.
 */
export function tripFormReducer(values: TripFormValues, action: TripFormAction): TripFormValues {
  return normalizeTrip(applyEdit(values, action));
}

// ---------------------------------------------------------------------------
// Is the trip complete?
// ---------------------------------------------------------------------------

export interface TripCheck {
  /** The trip as the airline links and the data source need it, or null while a field is not valid. */
  query: SearchQuery | null;
  errors: TripFieldErrors;
}

/**
 * Checks the form with the same schema the API will use.
 * `today` is the viewer's current day, e.g. "2026-11-13".
 */
export function checkTrip(values: TripFormValues, today: IsoDate): TripCheck {
  const result = searchQuerySchema(today).safeParse({
    tripType: values.tripType,
    legs: values.legs.map((leg) => ({
      // Only an airport picked from the list counts. Typed text that was never
      // matched to an airport is sent as "", which the schema refuses.
      origin: leg.origin.airport?.code ?? "",
      destination: leg.destination.airport?.code ?? "",
      date: leg.date,
      cabin: leg.cabin,
    })),
    passengers: values.passengers,
  });
  if (result.success) return { query: result.data, errors: {} };
  return { query: null, errors: fieldErrors(result.error) };
}

/** A mistake in the form, located for the one line of errors under it. */
export interface TripError {
  /** The flight the mistake is in, or null for the travellers or the trip as a whole. */
  legIndex: number | null;
  field: LegFieldName | "passengers" | null;
  message: ValidationMessageKey;
}

/** The first mistake in the order of the screen: flight by flight, then the travellers. */
export function firstTripError(errors: TripFieldErrors, legCount: number): TripError | null {
  for (let legIndex = 0; legIndex < legCount; legIndex += 1) {
    for (const field of LEG_FIELDS) {
      const message = errors[legFieldPath(legIndex, field)];
      if (message !== undefined) return { legIndex, field, message };
    }
  }
  if (errors.passengers !== undefined) {
    return { legIndex: null, field: "passengers", message: errors.passengers };
  }
  // Anything left is about the trip as a whole (the number of flights).
  const other = Object.values(errors).find((message) => message !== undefined);
  return other === undefined ? null : { legIndex: null, field: null, message: other };
}

// ---------------------------------------------------------------------------
// Putting an earlier search back into the form
// ---------------------------------------------------------------------------

function airportChoiceForCode(code: string, airports: readonly Airport[]): AirportChoice {
  // A city code ("NYC") is an "all airports" choice, not a single airport.
  const airport = findAirport(airports, code) ?? metroAirport(code);
  // An unknown code (or an airport list that has not loaded yet) is shown as
  // typed text, so the person sees it and can pick the airport from the list.
  if (airport === null) return { airport: null, text: code };
  return { airport, text: airportLabel(airport) };
}

/** The form values that repeat an earlier search. */
export function tripFromSearch(search: Search, airports: readonly Airport[]): TripFormValues {
  return normalizeTrip({
    tripType: search.tripType,
    legs: search.legs.map((leg, index) => ({
      key: index,
      origin: airportChoiceForCode(leg.origin, airports),
      destination: airportChoiceForCode(leg.destination, airports),
      date: leg.date,
      cabin: leg.cabin,
    })),
    passengers: search.passengers,
  });
}
