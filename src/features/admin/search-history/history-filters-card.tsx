"use client";

/**
 * The filters above the search history, in the style of the design: one
 * chip per person (with how many searches they made), airline chips when
 * there is more than one airline, a round search box for airport codes, and
 * a date range in the design's date pickers.
 */
import { ChipGroup } from "@/components/ui/chip-group";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import type { Airline } from "@/core/types";
import { useT } from "@/i18n";

import type { HistoryFilters, HistoryPerson } from "./history-filter";

/** The value of the "Everyone" and "All airlines" chips: no real id is "". */
const NO_CHOICE = "";

export function HistoryFiltersCard({
  filters,
  people,
  airlines,
  totalCount,
  onChange,
}: {
  filters: HistoryFilters;
  /** Everybody who appears in the history: the person chips. */
  people: readonly HistoryPerson[];
  airlines: readonly Airline[];
  /** How many searches there are in all, for the "Everyone" chip. */
  totalCount: number;
  onChange: (filters: HistoryFilters) => void;
}) {
  const t = useT();
  const texts = t.adminSearches.filters;

  return (
    <div className="grid gap-2">
      <ChipGroup
        label={texts.person}
        size="sm"
        value={filters.userId ?? NO_CHOICE}
        onValueChange={(value) =>
          onChange({ ...filters, userId: value === NO_CHOICE ? null : value })
        }
        options={[
          { value: NO_CHOICE, label: texts.everyone, count: totalCount },
          ...people.map((person) => ({
            value: person.userId,
            // Somebody who has left the team is no longer in the team list.
            label: person.name ?? t.common.unknownPerson,
            count: person.searchCount,
          })),
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          shape="pill"
          aria-label={texts.route}
          placeholder={texts.routePlaceholder}
          className="min-w-0 flex-[1_1_200px]"
          value={filters.route}
          onChange={(event) => onChange({ ...filters, route: event.target.value })}
        />
        <div className="w-full sm:w-44">
          <DatePicker
            aria-label={texts.dateFrom}
            placeholder={texts.dateFrom}
            clearable
            value={filters.dateFrom}
            max={filters.dateTo}
            onValueChange={(dateFrom) => onChange({ ...filters, dateFrom })}
            className="min-h-10 rounded-full bg-surface text-[0.875rem]"
          />
        </div>
        <div className="w-full sm:w-44">
          <DatePicker
            aria-label={texts.dateTo}
            placeholder={texts.dateTo}
            clearable
            align="end"
            value={filters.dateTo}
            min={filters.dateFrom}
            onValueChange={(dateTo) => onChange({ ...filters, dateTo })}
            className="min-h-10 rounded-full bg-surface text-[0.875rem]"
          />
        </div>
      </div>

      {airlines.length > 1 ? (
        <ChipGroup
          label={texts.airline}
          size="sm"
          value={filters.airlineId ?? NO_CHOICE}
          onValueChange={(value) =>
            onChange({ ...filters, airlineId: value === NO_CHOICE ? null : value })
          }
          options={[
            { value: NO_CHOICE, label: texts.allAirlines },
            ...airlines.map((airline) => ({ value: airline.id, label: airline.name })),
          ]}
        />
      ) : null}
    </div>
  );
}
