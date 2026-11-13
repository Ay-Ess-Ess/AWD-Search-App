"use client";

/**
 * One airport field of the trip form (From or To): a text input that
 * suggests airports while the person types a city, a name or a code.
 */
import type { ReactNode } from "react";
import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { airportLabel, findAirport, searchAirports, type Airport } from "@/core/airports";
import { useT } from "@/i18n";
import type { AirportChoice } from "./trip-form-state";

/** Three letters and nothing else, e.g. "ewr" or "EWR". */
const AIRPORT_CODE = /^[A-Za-z]{3}$/;

function airportKey(airport: Airport): string {
  return airport.code;
}

/** One suggestion: "Newark (EWR)" and, smaller, the full name and the country. */
function AirportOption({ airport }: { airport: Airport }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span>{airportLabel(airport)}</span>
      <span className="text-sm text-fg-muted">
        {airport.name} · {airport.country}
      </span>
    </span>
  );
}

function renderAirportOption(airport: Airport): ReactNode {
  return <AirportOption airport={airport} />;
}

export interface AirportFieldProps {
  /** The visible label, which is also the accessible name of the input. */
  label: string;
  choice: AirportChoice;
  /** The full airport list. Empty while it is loading. */
  airports: readonly Airport[];
  airportsLoading: boolean;
  /** The error sentence to show under the field, if any. */
  error?: string;
  /** A small icon inside the box, before the text. */
  icon: ReactNode;
  className?: string;
  onTextChange: (text: string) => void;
  /** Called with the picked airport, or with null when the text no longer matches the pick. */
  onAirportChange: (airport: Airport | null) => void;
}

export function AirportField({
  label,
  choice,
  airports,
  airportsLoading,
  error,
  icon,
  className,
  onTextChange,
  onAirportChange,
}: AirportFieldProps) {
  const t = useT();
  const matches = searchAirports(airports, choice.text);

  /**
   * People who know the code type "EWR" and press Tab without opening the
   * list. When the text is exactly one airport's code, that airport is taken.
   */
  function pickTypedCode() {
    if (choice.airport !== null) return;

    const typed = choice.text.trim();
    if (!AIRPORT_CODE.test(typed)) return;

    const airport = findAirport(airports, typed);
    if (airport !== null) onAirportChange(airport);
  }

  return (
    <Field label={label} error={error} className={className}>
      {(control) => (
        // The Combobox has no "left the field" event of its own. Focus events
        // bubble, so the wrapper hears the input losing focus. Clicking a
        // suggestion does not count: the list keeps the focus in the input.
        <div onBlur={pickTypedCode}>
          <Combobox
            {...control}
            items={matches}
            value={choice.airport}
            onValueChange={onAirportChange}
            query={choice.text}
            onQueryChange={onTextChange}
            itemKey={airportKey}
            itemLabel={airportLabel}
            renderItem={renderAirportOption}
            placeholder={t.search.form.airportPlaceholder}
            emptyText={t.search.form.noAirports}
            loading={airportsLoading}
            leading={icon}
          />
        </div>
      )}
    </Field>
  );
}
