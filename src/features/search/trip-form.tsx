"use client";

/**
 * The search panel of the Search page, as in the design: the trip type
 * (One way / Round trip / Multi-city) and the travellers stepper on top,
 * then the fields of each flight, "+ Add another flight" on a multi-city
 * trip, then the airline buttons, and one line that
 * says what is missing. It only shows and edits the values; the screen owns
 * them and decides when the errors become visible.
 */
import { useId, useRef, type Dispatch, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TRIP_TYPES, type IsoDate } from "@/core/types";
import { LoadError } from "@/features/shell/load-error";
import { fill, useT, type Messages } from "@/i18n";
import { focusFirstField } from "./focus-trip-form";
import { LegFields } from "./leg-fields";
import { legTitle } from "./leg-title";
import { PassengerStepper } from "./passenger-stepper";
import {
  canAddLeg,
  canRemoveLeg,
  earliestDayForLeg,
  firstTripError,
  type LegFieldName,
  type TripError,
  type TripFieldErrors,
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
  /** The bottom rows: the airline buttons and the trip steps. */
  actions: ReactNode;
}

/** The one line of errors under the form: "Return · Date: The date cannot be in the past." */
function errorLine(t: Messages, values: TripFormValues, error: TripError): string {
  const message = t.common.validation[error.message];
  if (error.field === null) return message;

  const fieldLabels: Record<LegFieldName | "passengers", string> = {
    origin: t.search.form.from,
    destination: t.search.form.to,
    date: t.search.form.date,
    cabin: t.search.form.cabin,
    passengers: t.search.form.passengers,
  };
  const field = fieldLabels[error.field];
  // With one flight there is nothing to tell apart: "Date: …" says it all.
  if (error.legIndex === null || values.legs.length === 1) {
    return fill(t.search.form.fieldError, { field, message });
  }
  const leg = legTitle(t, values.tripType, error.legIndex);
  return fill(t.search.form.legFieldError, { leg, field, message });
}

export function TripForm({ values, dispatch, errors, today, fieldsRef, actions }: TripFormProps) {
  const t = useT();
  const airports = useAirports();
  const errorId = useId();
  // On a round trip, picking the outbound date moves focus to the return date box.
  const returnDateRef = useRef<HTMLButtonElement>(null);
  const roundTrip = values.tripType === "round_trip";

  // The design has one line of errors under the form. It names the first
  // field that needs attention; the boxes of all of them get a warning border.
  const firstError = firstTripError(errors, values.legs.length);
  const errorText = firstError === null ? null : errorLine(t, values, firstError);

  function chooseTripType(value: string) {
    const tripType = TRIP_TYPES.find((option) => option === value);
    if (tripType !== undefined) dispatch({ type: "tripTypeChanged", tripType });
  }

  /** Focus goes to the first field of a flight, so the keyboard stays in the form. */
  function focusLeg(legIndex: number) {
    const legs = fieldsRef.current?.querySelectorAll<HTMLElement>("[data-leg]");
    focusFirstField(legs?.[Math.min(legIndex, legs.length - 1)] ?? null);
  }

  function addLeg() {
    // flushSync puts the new flight on the page before focus moves into it.
    flushSync(() => dispatch({ type: "legAdded" }));
    focusLeg(values.legs.length);
  }

  function removeLeg(legIndex: number) {
    flushSync(() => dispatch({ type: "legRemoved", leg: legIndex }));
    // The button pressed is gone: focus goes to the flight that took its place.
    focusLeg(legIndex);
  }

  return (
    <section
      aria-label={t.search.form.heading}
      className="mt-[26px] grid gap-3.5 rounded-panel border border-border bg-surface p-[clamp(12px,2vw,18px)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <SegmentedControl
          label={t.search.form.tripType}
          value={values.tripType}
          onValueChange={chooseTripType}
          options={TRIP_TYPES.map((tripType) => ({
            value: tripType,
            label: t.common.tripTypes[tripType],
          }))}
        />
        <PassengerStepper
          value={values.passengers}
          onChange={(passengers) => dispatch({ type: "passengersChanged", passengers })}
        />
      </div>

      {airports.isError ? (
        <LoadError error={airports.error} onRetry={() => airports.refetch()} />
      ) : null}

      <div ref={fieldsRef} className="grid gap-3.5">
        {values.legs.map((leg, legIndex) => (
          <LegFields
            key={leg.key}
            leg={leg}
            legIndex={legIndex}
            title={legTitle(t, values.tripType, legIndex)}
            airportsFollowOutbound={values.tripType === "round_trip" && legIndex === 1}
            onRemove={canRemoveLeg(values) ? () => removeLeg(legIndex) : undefined}
            earliestDay={earliestDayForLeg(values, legIndex, today)}
            errors={errors}
            errorId={errorId}
            airports={airports.data ?? []}
            airportsLoading={airports.isPending}
            dispatch={dispatch}
            dateTriggerRef={roundTrip && legIndex === 1 ? returnDateRef : undefined}
            dateAdvanceRef={roundTrip && legIndex === 0 ? returnDateRef : undefined}
          />
        ))}
      </div>

      {canAddLeg(values) ? (
        <div>
          <button
            type="button"
            onClick={addLeg}
            className="min-h-12 rounded-field border border-dashed border-fg-muted px-4 text-[0.875rem] font-bold text-fg transition-colors duration-150 hover:border-fg"
          >
            <span aria-hidden="true">+ </span>
            {t.search.form.addLeg}
          </button>
        </div>
      ) : null}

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
