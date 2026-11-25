"use client";

/**
 * One airport field of the trip form (From or To), as in the design: a big
 * box with the label inside, and a list of airports under it while the
 * person types a city, a name or a code. Each suggestion shows the code on a
 * tile (lime while highlighted), the city and country, and the airport name.
 */
import type { ReactNode } from "react";
import { Combobox } from "@/components/ui/combobox";
import {
  airportLabel,
  findAirport,
  metroAirport,
  metroForQuery,
  searchAirports,
  type Airport,
} from "@/core/airports";
import { formatCountry } from "@/core/format";
import { plural, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import type { AirportChoice } from "./trip-form-state";

/** Three letters and nothing else, e.g. "ewr" or "EWR". */
const AIRPORT_CODE = /^[A-Za-z]{3}$/;

/** How many suggestions the list shows. */
const SUGGESTION_LIMIT = 12;

function airportKey(airport: Airport): string {
  return airport.code;
}

/**
 * One suggestion row: code tile, "City, Country", and a second line — the
 * airport name, or "All airports" for a city's "all airports" row (NYC …) —
 * plus a tag on the right.
 */
function AirportOption({
  airport,
  tag,
  allAirportsLabel,
}: {
  airport: Airport;
  tag: string;
  allAirportsLabel: string;
}) {
  const place = airport.city.trim() === "" ? airport.name : airport.city;
  const secondLine = airport.allAirports ? allAirportsLabel : airport.name;
  return (
    <span className="grid min-h-10 grid-cols-[50px_minmax(0,1fr)_auto] items-center gap-3">
      <span className="grid h-10 w-[50px] place-items-center rounded-lg border border-border bg-bg font-mono text-[0.875rem] font-bold group-data-highlighted:border-accent group-data-highlighted:bg-accent group-data-highlighted:text-on-accent">
        {airport.code}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-base font-bold">
          {place}
          <span className="font-medium text-fg-muted">, {formatCountry(airport.country)}</span>
        </span>
        <span
          className={cn(
            "block truncate text-sm",
            airport.allAirports ? "font-semibold text-accent" : "text-fg-muted",
          )}
        >
          {secondLine}
        </span>
      </span>
      <span className="text-xs font-bold text-fg-muted">{tag}</span>
    </span>
  );
}

export interface AirportFieldProps {
  id: string;
  /** The visible label inside the box, which is also the accessible name of the input. */
  label: string;
  choice: AirportChoice;
  /** The airport chosen in the other field: listed but not choosable. */
  otherAirport: Airport | null;
  /** Which word to use for the other field's airport: "Your destination" or "Your origin". */
  otherTag: string;
  /** The full airport list. Empty while it is loading. */
  airports: readonly Airport[];
  airportsLoading: boolean;
  invalid: boolean;
  /** The id of the error line under the form, while it talks about this field. */
  errorId?: string;
  /** An element inside the box on the right, e.g. the swap button. */
  trailing?: ReactNode;
  onTextChange: (text: string) => void;
  /** Called with the picked airport, or with null when the text no longer matches the pick. */
  onAirportChange: (airport: Airport | null) => void;
}

export function AirportField({
  id,
  label,
  choice,
  otherAirport,
  otherTag,
  airports,
  airportsLoading,
  invalid,
  errorId,
  trailing,
  onTextChange,
  onAirportChange,
}: AirportFieldProps) {
  const t = useT();
  const matches = searchAirports(airports, choice.text, SUGGESTION_LIMIT);
  // The city a typed query names (New York, London …): its airports are listed
  // together under one header, led by the "all airports" row.
  const metro = metroForQuery(choice.text);

  /**
   * People who know the code type "EWR" and press Tab without opening the
   * list. When the text is exactly one airport's code, that airport is taken.
   */
  function pickTypedCode() {
    if (choice.airport !== null) return;

    const typed = choice.text.trim();
    if (!AIRPORT_CODE.test(typed)) return;

    // A city code ("NYC") picks its "all airports" choice, like an airport code.
    const airport = findAirport(airports, typed) ?? metroAirport(typed);
    if (airport !== null && airport.code !== otherAirport?.code) onAirportChange(airport);
  }

  function tagOf(airport: Airport): string {
    if (airport.code === otherAirport?.code) return otherTag;
    if (airport.code === choice.airport?.code) return t.search.form.tagSelected;
    return "";
  }

  /** The city header above the "all airports" row that leads a city's group. */
  function groupLabelOf(airport: Airport): string | undefined {
    return metro !== null && airport.allAirports === true ? metro.city : undefined;
  }

  return (
    // The Combobox has no "left the field" event of its own. Focus events
    // bubble, so the wrapper hears the input losing focus. Clicking a
    // suggestion does not count: the list keeps the focus in the input.
    <div onBlur={pickTypedCode} className="relative min-w-0">
      <Combobox
        id={id}
        appearance="field"
        label={label}
        items={matches}
        value={choice.airport}
        onValueChange={onAirportChange}
        query={choice.text}
        onQueryChange={onTextChange}
        itemKey={airportKey}
        itemLabel={airportLabel}
        renderItem={(airport) => (
          <AirportOption
            airport={airport}
            tag={tagOf(airport)}
            allAirportsLabel={t.search.form.allAirports}
          />
        )}
        isItemDisabled={(airport) => airport.code === otherAirport?.code}
        groupLabel={groupLabelOf}
        placeholder={t.search.form.airportPlaceholder}
        emptyText={t.search.form.noAirports}
        emptyHint={t.search.form.noAirportsHint}
        listTitle={t.search.form.matchingAirports}
        listCount={plural(matches.length, t.search.form.airportCount)}
        showKeyHints
        loading={airportsLoading}
        trailing={trailing}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid ? errorId : undefined}
      />
    </div>
  );
}
