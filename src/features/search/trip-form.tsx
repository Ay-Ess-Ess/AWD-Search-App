"use client";

/**
 * Block A of the Search page: the trip form (From, To, date, cabin and
 * passengers). It only shows and edits the values; the screen owns them and
 * decides when the errors become visible.
 */
import { ArrowLeftRight, PlaneLanding, PlaneTakeoff } from "lucide-react";
import type { Dispatch, RefObject } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { CABINS, type IsoDate } from "@/core/types";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { AirportField } from "./airport-field";
import type {
  TripFieldErrors,
  TripFieldName,
  TripFormAction,
  TripFormValues,
} from "./trip-form-state";
import { useAirports } from "./use-airports";

/** The choices of the Passengers dropdown: "1" to "9". */
const PASSENGER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((count) => ({
  value: String(count),
  label: String(count),
}));

export interface TripFormProps {
  values: TripFormValues;
  dispatch: Dispatch<TripFormAction>;
  /** The errors to show right now. Empty until the person has tried to open an airline. */
  errors: TripFieldErrors;
  /** The viewer's current day: the earliest date that can be chosen. */
  today: IsoDate;
  /** Lets the screen move focus into the form (see focus-trip-form.ts). */
  fieldsRef: RefObject<HTMLDivElement | null>;
}

export function TripForm({ values, dispatch, errors, today, fieldsRef }: TripFormProps) {
  const t = useT();
  const airports = useAirports();
  const airportList = airports.data ?? [];

  function errorText(field: TripFieldName): string | undefined {
    const messageKey = errors[field];
    return messageKey === undefined ? undefined : t.common.validation[messageKey];
  }

  function chooseCabin(value: string) {
    const cabin = CABINS.find((option) => option === value);
    if (cabin !== undefined) dispatch({ type: "cabinChanged", cabin });
  }

  return (
    <Card>
      <CardHeader title={t.search.form.heading} />
      <CardBody className="space-y-3">
        {airports.isError ? (
          <LoadError error={airports.error} onRetry={() => airports.refetch()} />
        ) : null}

        <div ref={fieldsRef} className="grid gap-3 lg:grid-cols-2">
          {/* From and To sit side by side; on a phone they stack, with the swap button between them. */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <AirportField
              label={t.search.form.from}
              className="min-w-0 sm:flex-1"
              choice={values.origin}
              airports={airportList}
              airportsLoading={airports.isPending}
              error={errorText("origin")}
              icon={<PlaneTakeoff className="size-4" aria-hidden="true" />}
              onTextChange={(text) =>
                dispatch({ type: "airportTextChanged", field: "origin", text })
              }
              onAirportChange={(airport) =>
                dispatch({ type: "airportChanged", field: "origin", airport })
              }
            />
            {/* The top margin (the height of a field label) lines the button up with the two inputs. */}
            <IconButton
              label={t.search.form.swap}
              variant="secondary"
              className="self-center sm:mt-5.5 sm:self-start"
              onClick={() => dispatch({ type: "airportsSwapped" })}
            >
              <ArrowLeftRight className="size-4 rotate-90 sm:rotate-0" aria-hidden="true" />
            </IconButton>
            <AirportField
              label={t.search.form.to}
              className="min-w-0 sm:flex-1"
              choice={values.destination}
              airports={airportList}
              airportsLoading={airports.isPending}
              error={errorText("destination")}
              icon={<PlaneLanding className="size-4" aria-hidden="true" />}
              onTextChange={(text) =>
                dispatch({ type: "airportTextChanged", field: "destination", text })
              }
              onAirportChange={(airport) =>
                dispatch({ type: "airportChanged", field: "destination", airport })
              }
            />
          </div>

          {/* Passengers holds one digit, so it gets a narrow column and the other two share the rest. */}
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_6.5rem]">
            <Field label={t.search.form.date} error={errorText("date")}>
              {(control) => (
                <Input
                  {...control}
                  type="date"
                  min={today}
                  className="tabular-nums"
                  value={values.date}
                  onChange={(event) => dispatch({ type: "dateChanged", date: event.target.value })}
                />
              )}
            </Field>

            <Field label={t.search.form.cabin} error={errorText("cabin")}>
              {(control) => (
                <Select
                  {...control}
                  value={values.cabin}
                  onValueChange={chooseCabin}
                  options={CABINS.map((cabin) => ({
                    value: cabin,
                    label: t.common.cabins[cabin],
                  }))}
                />
              )}
            </Field>

            <Field label={t.search.form.passengers} error={errorText("passengers")}>
              {(control) => (
                <Select
                  {...control}
                  value={String(values.passengers)}
                  onValueChange={(value) =>
                    dispatch({ type: "passengersChanged", passengers: Number(value) })
                  }
                  options={PASSENGER_OPTIONS}
                />
              )}
            </Field>
          </div>
        </div>

        <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-fg-muted">
          <span>{t.search.form.oneWayNote}</span>
          {/* Always on the page, so screen readers announce the text when it appears. */}
          <span role="status">{airports.isPending ? t.search.form.loadingAirports : null}</span>
        </p>
      </CardBody>
    </Card>
  );
}
