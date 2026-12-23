"use client";

/**
 * The fields of one flight in the search panel, as in the design: the
 * flight's title ("OUTBOUND", "FLIGHT 2") with "× Remove" on the right, then
 * four boxes (From, To, Date, Cabin). On the return flight of a round trip
 * the two airport boxes are not editable: they follow the outbound flight.
 */
import { useId, type Dispatch, type RefObject } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { Dropdown } from "@/components/ui/dropdown";
import {
  FIELD_BOX_LABEL_CLASSES,
  FIELD_BOX_VALUE_CLASSES,
  fieldBoxClasses,
} from "@/components/ui/field-box";
import { airportLabel, type Airport } from "@/core/airports";
import { CABINS, type IsoDate } from "@/core/types";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { AirportField } from "./airport-field";
import {
  legFieldPath,
  type AirportChoice,
  type LegFieldName,
  type LegFormValues,
  type TripFieldErrors,
  type TripFormAction,
} from "./trip-form-state";

/** An airport box that only shows the airport, for the return flight of a round trip. */
function FollowedAirportBox({ label, choice }: { label: string; choice: AirportChoice }) {
  const t = useT();
  return (
    <div className={cn(fieldBoxClasses({}), "min-w-0")}>
      <span className={FIELD_BOX_LABEL_CLASSES}>
        {fill(t.search.form.sameAsOutbound, { field: label })}
      </span>
      <span className={cn(FIELD_BOX_VALUE_CLASSES, "block truncate text-fg-muted")}>
        {choice.airport === null ? t.search.form.notChosenYet : airportLabel(choice.airport)}
      </span>
    </div>
  );
}

export interface LegFieldsProps {
  leg: LegFormValues;
  /** The place of the flight in the trip, counted from 0. */
  legIndex: number;
  title: string;
  /** True on the return flight of a round trip: its airports follow the outbound flight. */
  airportsFollowOutbound: boolean;
  /** Shows "× Remove" when given. */
  onRemove?: () => void;
  /** The first day that can be chosen for this flight. */
  earliestDay: IsoDate;
  errors: TripFieldErrors;
  /** The id of the error line under the form. */
  errorId: string;
  airports: readonly Airport[];
  airportsLoading: boolean;
  dispatch: Dispatch<TripFormAction>;
  /** Forwarded to this flight's date box, so another flight can focus it. */
  dateTriggerRef?: RefObject<HTMLButtonElement | null>;
  /** When this flight's date is picked, move focus here (e.g. the return date box). */
  dateAdvanceRef?: RefObject<HTMLElement | null>;
}

export function LegFields({
  leg,
  legIndex,
  title,
  airportsFollowOutbound,
  onRemove,
  earliestDay,
  errors,
  errorId,
  airports,
  airportsLoading,
  dispatch,
  dateTriggerRef,
  dateAdvanceRef,
}: LegFieldsProps) {
  const t = useT();
  const titleId = useId();
  const fromId = useId();
  const toId = useId();
  const dateId = useId();
  const cabinId = useId();

  const isInvalid = (field: LegFieldName) => errors[legFieldPath(legIndex, field)] !== undefined;

  function chooseCabin(value: string) {
    const cabin = CABINS.find((option) => option === value);
    if (cabin !== undefined) dispatch({ type: "cabinChanged", leg: legIndex, cabin });
  }

  return (
    // `data-leg` lets the form find a flight's fields to move focus there.
    <div role="group" aria-labelledby={titleId} data-leg={legIndex} className="grid gap-1.5">
      <div className="flex min-h-6 items-center justify-between gap-2.5">
        <h2 id={titleId} className="text-xs font-extrabold tracking-[0.08em] uppercase">
          {title}
        </h2>
        {onRemove === undefined ? null : (
          <button
            type="button"
            aria-label={fill(t.search.form.removeLegLabel, { leg: title })}
            onClick={onRemove}
            className="min-h-8 px-1 text-[13px] font-bold text-fg-muted transition-colors duration-150 hover:text-fg"
          >
            <span aria-hidden="true">× </span>
            {t.search.form.removeLeg}
          </button>
        )}
      </div>

      {/* Four boxes side by side on a wide screen, two by two on a tablet, one under the other on a phone. */}
      <div className="grid gap-2 min-[560px]:grid-cols-2 min-[960px]:grid-cols-4">
        {airportsFollowOutbound ? (
          <>
            <FollowedAirportBox label={t.search.form.from} choice={leg.origin} />
            <FollowedAirportBox label={t.search.form.to} choice={leg.destination} />
          </>
        ) : (
          <>
            <AirportField
              id={fromId}
              label={t.search.form.from}
              choice={leg.origin}
              otherAirport={leg.destination.airport}
              otherTag={t.search.form.tagDestination}
              airports={airports}
              airportsLoading={airportsLoading}
              invalid={isInvalid("origin")}
              errorId={errorId}
              onTextChange={(text) =>
                dispatch({ type: "airportTextChanged", leg: legIndex, field: "origin", text })
              }
              onAirportChange={(airport) =>
                dispatch({ type: "airportChanged", leg: legIndex, field: "origin", airport })
              }
              trailing={
                <button
                  type="button"
                  title={t.search.form.swap}
                  aria-label={t.search.form.swap}
                  onClick={() => dispatch({ type: "airportsSwapped", leg: legIndex })}
                  className="absolute top-[11px] right-2 grid size-10 place-items-center rounded-full border border-border bg-surface text-base text-fg transition-colors duration-150 hover:border-fg"
                >
                  <span aria-hidden="true">⇄</span>
                </button>
              }
            />
            <AirportField
              id={toId}
              label={t.search.form.to}
              choice={leg.destination}
              otherAirport={leg.origin.airport}
              otherTag={t.search.form.tagOrigin}
              airports={airports}
              airportsLoading={airportsLoading}
              invalid={isInvalid("destination")}
              errorId={errorId}
              onTextChange={(text) =>
                dispatch({ type: "airportTextChanged", leg: legIndex, field: "destination", text })
              }
              onAirportChange={(airport) =>
                dispatch({ type: "airportChanged", leg: legIndex, field: "destination", airport })
              }
            />
          </>
        )}
        <DatePicker
          id={dateId}
          triggerRef={dateTriggerRef}
          advanceFocusRef={dateAdvanceRef}
          appearance="field"
          label={t.search.form.date}
          placeholder={t.search.form.datePlaceholder}
          value={leg.date}
          min={earliestDay}
          align="end"
          aria-invalid={isInvalid("date") ? true : undefined}
          aria-describedby={isInvalid("date") ? errorId : undefined}
          onValueChange={(date) => dispatch({ type: "dateChanged", leg: legIndex, date })}
        />
        <Dropdown
          id={cabinId}
          appearance="field"
          label={t.search.form.cabin}
          value={leg.cabin}
          align="end"
          onValueChange={chooseCabin}
          aria-invalid={isInvalid("cabin") ? true : undefined}
          aria-describedby={isInvalid("cabin") ? errorId : undefined}
          options={CABINS.map((cabin) => ({ value: cabin, label: t.common.cabins[cabin] }))}
        />
      </div>
    </div>
  );
}
