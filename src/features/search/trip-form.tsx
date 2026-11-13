"use client";

/**
 * The search panel of the Search page, as in the design: the flight title
 * and the travellers stepper on top, then the four field boxes (From, To,
 * Date, Cabin), then the extension state and the airline buttons, and one
 * line that says what is missing. It only shows and edits the values; the
 * screen owns them and decides when the errors become visible.
 */
import { useId, type Dispatch, type ReactNode, type RefObject } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { Dropdown } from "@/components/ui/dropdown";
import { CABINS, type IsoDate } from "@/core/types";
import { LoadError } from "@/features/shell/load-error";
import { fill, useT } from "@/i18n";
import { AirportField } from "./airport-field";
import { PassengerStepper } from "./passenger-stepper";
import {
  TRIP_FIELDS,
  type TripFieldErrors,
  type TripFieldName,
  type TripFormAction,
  type TripFormValues,
} from "./trip-form-state";
import { useAirports } from "./use-airports";

export interface TripFormProps {
  values: TripFormValues;
  dispatch: Dispatch<TripFormAction>;
  /** The errors to show right now. Empty until the person has tried to open an airline. */
  errors: TripFieldErrors;
  /** The viewer's current day: the earliest date that can be chosen. */
  today: IsoDate;
  /** Lets the screen move focus into the form (see focus-trip-form.ts). */
  fieldsRef: RefObject<HTMLDivElement | null>;
  /** The bottom row: the extension state and the airline buttons. */
  actions: ReactNode;
}

export function TripForm({ values, dispatch, errors, today, fieldsRef, actions }: TripFormProps) {
  const t = useT();
  const airports = useAirports();
  const airportList = airports.data ?? [];
  const errorId = useId();
  const fromId = useId();
  const toId = useId();
  const dateId = useId();
  const cabinId = useId();

  const fieldLabels: Record<TripFieldName, string> = {
    origin: t.search.form.from,
    destination: t.search.form.to,
    date: t.search.form.date,
    cabin: t.search.form.cabin,
    passengers: t.search.form.passengers,
  };

  // The design has one line of errors under the form. It names the first
  // field that needs attention; the boxes of all of them get a warning border.
  const firstError = TRIP_FIELDS.find((field) => errors[field] !== undefined);
  const firstMessageKey = firstError === undefined ? undefined : errors[firstError];
  const errorText =
    firstError === undefined || firstMessageKey === undefined
      ? null
      : fill(t.search.form.fieldError, {
          field: fieldLabels[firstError],
          message: t.common.validation[firstMessageKey],
        });

  function chooseCabin(value: string) {
    const cabin = CABINS.find((option) => option === value);
    if (cabin !== undefined) dispatch({ type: "cabinChanged", cabin });
  }

  return (
    <section
      aria-label={t.search.form.heading}
      className="mt-[26px] grid gap-3.5 rounded-panel border border-border bg-surface p-[clamp(12px,2vw,18px)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <h2 className="text-xs font-extrabold tracking-[0.08em] uppercase">
          {t.search.form.flightTitle}
        </h2>
        <PassengerStepper
          value={values.passengers}
          onChange={(passengers) => dispatch({ type: "passengersChanged", passengers })}
        />
      </div>

      {airports.isError ? (
        <LoadError error={airports.error} onRetry={() => airports.refetch()} />
      ) : null}

      {/* Four boxes side by side on a wide screen, two by two on a tablet, one under the other on a phone. */}
      <div ref={fieldsRef} className="grid gap-2 min-[560px]:grid-cols-2 min-[960px]:grid-cols-4">
        <AirportField
          id={fromId}
          label={t.search.form.from}
          choice={values.origin}
          otherAirport={values.destination.airport}
          otherTag={t.search.form.tagDestination}
          airports={airportList}
          airportsLoading={airports.isPending}
          invalid={errors.origin !== undefined}
          errorId={errorId}
          onTextChange={(text) => dispatch({ type: "airportTextChanged", field: "origin", text })}
          onAirportChange={(airport) =>
            dispatch({ type: "airportChanged", field: "origin", airport })
          }
          trailing={
            <button
              type="button"
              title={t.search.form.swap}
              aria-label={t.search.form.swap}
              onClick={() => dispatch({ type: "airportsSwapped" })}
              className="absolute top-[11px] right-2 grid size-10 place-items-center rounded-full border border-border bg-surface text-base text-fg transition-colors duration-150 hover:border-fg"
            >
              <span aria-hidden="true">⇄</span>
            </button>
          }
        />
        <AirportField
          id={toId}
          label={t.search.form.to}
          choice={values.destination}
          otherAirport={values.origin.airport}
          otherTag={t.search.form.tagOrigin}
          airports={airportList}
          airportsLoading={airports.isPending}
          invalid={errors.destination !== undefined}
          errorId={errorId}
          onTextChange={(text) =>
            dispatch({ type: "airportTextChanged", field: "destination", text })
          }
          onAirportChange={(airport) =>
            dispatch({ type: "airportChanged", field: "destination", airport })
          }
        />
        <DatePicker
          id={dateId}
          appearance="field"
          label={t.search.form.date}
          placeholder={t.search.form.datePlaceholder}
          value={values.date}
          min={today}
          align="end"
          aria-invalid={errors.date !== undefined ? true : undefined}
          aria-describedby={errors.date !== undefined ? errorId : undefined}
          onValueChange={(date) => dispatch({ type: "dateChanged", date })}
        />
        <Dropdown
          id={cabinId}
          appearance="field"
          label={t.search.form.cabin}
          value={values.cabin}
          align="end"
          onValueChange={chooseCabin}
          aria-invalid={errors.cabin !== undefined ? true : undefined}
          aria-describedby={errors.cabin !== undefined ? errorId : undefined}
          options={CABINS.map((cabin) => ({ value: cabin, label: t.common.cabins[cabin] }))}
        />
      </div>

      {actions}

      {/* Always on the page, so screen readers announce the text when it appears. */}
      <p
        id={errorId}
        role="status"
        className="text-[0.875rem] font-semibold text-warning empty:hidden"
      >
        {errorText}
      </p>
      <p role="status" className="sr-only">
        {airports.isPending ? t.search.form.loadingAirports : null}
      </p>
    </section>
  );
}
