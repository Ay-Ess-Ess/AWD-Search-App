"use client";

/**
 * The airline filter above the live results: a combo box that opens a list of
 * the operating airlines in the results, each with a checkbox and an "Only"
 * shortcut, and an "All" button that clears the filter. The value is the set of
 * airlines to keep, or null for every airline (no filter).
 */
import { ChevronDown } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover } from "@/components/ui/popover";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";

export function AirlineFilter({
  airlines,
  value,
  onChange,
}: {
  /** Every operating airline in the results, in the order to list them. */
  airlines: readonly string[];
  /** The airlines to keep, or null for all of them. */
  value: string[] | null;
  onChange: (value: string[] | null) => void;
}) {
  const t = useT();
  const texts = t.search.results.filters;

  const selected = value ?? airlines;
  const isOn = (airline: string) => value === null || value.includes(airline);

  function toggle(airline: string) {
    const next = isOn(airline)
      ? selected.filter((name) => name !== airline)
      : [...selected, airline];
    // Every airline on is the same as no filter at all.
    onChange(next.length === airlines.length ? null : next);
  }

  const summary =
    value === null || value.length === airlines.length
      ? texts.airlineAll
      : value.length === 1
        ? (value[0] ?? texts.airlineAll)
        : fill(texts.airlineSome, { count: value.length, total: airlines.length });

  const trigger = (
    <button
      type="button"
      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-border bg-surface px-[13px] text-sm font-semibold text-fg transition-colors duration-150 hover:border-fg data-[popup-open]:border-fg"
    >
      <span className="text-fg-muted">{texts.airline}:</span>
      <span className="max-w-[160px] truncate">{summary}</span>
      <ChevronDown className="size-4 text-fg-muted" aria-hidden="true" />
    </button>
  );

  return (
    <Popover trigger={trigger} title={texts.airline} align="start">
      <div className="w-[240px]">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="label-caps">{texts.airline}</span>
          <button
            type="button"
            onClick={() => onChange(null)}
            className={cn(
              "rounded-sm text-sm font-semibold text-accent hover:underline",
              value === null && "pointer-events-none opacity-40",
            )}
          >
            {texts.airlineAll}
          </button>
        </div>
        <ul className="-mx-1 max-h-[260px] overflow-y-auto">
          {airlines.map((airline) => (
            <li key={airline} className="flex items-center justify-between gap-2 px-1">
              <Checkbox
                checked={isOn(airline)}
                onCheckedChange={() => toggle(airline)}
                label={airline}
                className="min-w-0 flex-1"
              />
              <button
                type="button"
                onClick={() => onChange([airline])}
                className="shrink-0 rounded-sm px-1 text-sm font-semibold text-fg-muted hover:text-fg hover:underline"
              >
                {texts.airlineOnly}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Popover>
  );
}
