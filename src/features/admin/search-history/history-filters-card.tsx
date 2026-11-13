"use client";

/**
 * The filter box above the search history: person, airline, route and a
 * date range, plus the button that clears them all.
 */
import { Search as SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import type { Airline } from "@/core/types";
import { fill, useT } from "@/i18n";

import { NO_FILTERS, type HistoryFilters, type HistoryPerson } from "./history-filter";

/** The value of the "Everyone" and "All airlines" options: no real id is "". */
const NO_CHOICE = "";

export function HistoryFiltersCard({
  filters,
  people,
  airlines,
  onChange,
}: {
  filters: HistoryFilters;
  /** Everybody who appears in the history: the choices of the "Person" filter. */
  people: readonly HistoryPerson[];
  airlines: readonly Airline[];
  onChange: (filters: HistoryFilters) => void;
}) {
  const t = useT();
  const texts = t.adminSearches.filters;

  const personOptions: SelectOption[] = [
    { value: NO_CHOICE, label: texts.everyone },
    ...people.map((person) => ({
      value: person.userId,
      label: fill(texts.personWithCount, {
        // Somebody who has left the team is no longer in the team list.
        name: person.name ?? t.common.unknownPerson,
        count: person.searchCount,
      }),
    })),
  ];

  const airlineOptions: SelectOption[] = [
    { value: NO_CHOICE, label: texts.allAirlines },
    ...airlines.map((airline) => ({ value: airline.id, label: airline.name })),
  ];

  return (
    <Card aria-label={texts.title}>
      {/* On a phone every filter takes a full row; on wider screens they share one or two rows. */}
      <CardBody className="flex flex-wrap items-end gap-3">
        <Field label={texts.person} className="w-full sm:w-56">
          {(control) => (
            <Select
              {...control}
              value={filters.userId ?? NO_CHOICE}
              onValueChange={(value) =>
                onChange({ ...filters, userId: value === NO_CHOICE ? null : value })
              }
              options={personOptions}
            />
          )}
        </Field>

        <Field label={texts.airline} className="w-full sm:w-44">
          {(control) => (
            <Select
              {...control}
              value={filters.airlineId ?? NO_CHOICE}
              onValueChange={(value) =>
                onChange({ ...filters, airlineId: value === NO_CHOICE ? null : value })
              }
              options={airlineOptions}
            />
          )}
        </Field>

        <Field label={texts.route} className="w-full sm:min-w-48 sm:flex-1">
          {(control) => (
            <Input
              {...control}
              type="search"
              placeholder={texts.routePlaceholder}
              leading={<SearchIcon className="size-4" aria-hidden="true" />}
              value={filters.route}
              onChange={(event) => onChange({ ...filters, route: event.target.value })}
            />
          )}
        </Field>

        <Field label={texts.dateFrom} className="w-full sm:w-40">
          {(control) => (
            <Input
              {...control}
              type="date"
              value={filters.dateFrom}
              onChange={(event) => onChange({ ...filters, dateFrom: event.target.value })}
            />
          )}
        </Field>

        <Field label={texts.dateTo} className="w-full sm:w-40">
          {(control) => (
            <Input
              {...control}
              type="date"
              value={filters.dateTo}
              onChange={(event) => onChange({ ...filters, dateTo: event.target.value })}
            />
          )}
        </Field>

        <Button onClick={() => onChange(NO_FILTERS)}>{texts.clear}</Button>
      </CardBody>
    </Card>
  );
}
