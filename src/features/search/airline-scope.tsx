"use client";

/**
 * The airline picker on the search form: a compact box that opens a checklist of
 * the airlines with live search. Tick any mix of them to search just those (in
 * parallel), press "Only" on a row to search that one alone, or "All airlines"
 * to search every one. It stays open while you choose, like the airline filter
 * on a results page.
 */
import { Popover as BasePopover } from "@base-ui/react/popover";
import { useState } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { compactBoxClasses, POPUP_PANEL_CLASSES } from "@/components/ui/field-box";
import { fill } from "@/i18n";
import { cn } from "@/lib/cn";

export interface ScopeAirline {
  id: string;
  name: string;
}

export interface AirlineScopeProps {
  /** The airlines with live search, in the order they are shown. */
  airlines: ReadonlyArray<ScopeAirline>;
  /** The ids ticked right now (every airline's id when "all" is chosen). */
  checkedIds: ReadonlyArray<string>;
  /** True when every airline is ticked. */
  allSelected: boolean;
  /** Ticks or unticks one airline. */
  onToggle: (airlineId: string) => void;
  /** Searches only this airline (unticks the rest). */
  onOnly: (airlineId: string) => void;
  /** Ticks every airline. */
  onSelectAll: () => void;
  /** The text in the closed box ("All airlines", an airline's name, or "N airlines"). */
  summary: string;
  /** Names the picker for screen readers. */
  label: string;
  allLabel: string;
  onlyLabel: string;
  /** The spoken label for a row's "Only" button, with an {airline} placeholder. */
  onlyAria: string;
  align?: "start" | "center" | "end";
  className?: string;
}

export function AirlineScope({
  airlines,
  checkedIds,
  allSelected,
  onToggle,
  onOnly,
  onSelectAll,
  summary,
  label,
  allLabel,
  onlyLabel,
  onlyAria,
  align = "end",
  className,
}: AirlineScopeProps) {
  const [open, setOpen] = useState(false);

  return (
    <BasePopover.Root open={open} onOpenChange={setOpen}>
      <BasePopover.Trigger
        aria-label={label}
        className={cn(compactBoxClasses({ open, invalid: false }), "cursor-pointer", className)}
      >
        <span className="truncate">{summary}</span>
        <span aria-hidden="true" className="text-[12px] font-normal text-fg-muted">
          ▾
        </span>
      </BasePopover.Trigger>

      <BasePopover.Portal>
        <BasePopover.Positioner align={align} sideOffset={8} className="z-50">
          <BasePopover.Popup
            aria-label={label}
            className={cn(POPUP_PANEL_CLASSES, "w-[min(320px,calc(100vw-28px))] p-1.5")}
          >
            <div className="flex items-center rounded-md px-2 py-1 hover:bg-sunken">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(next) => {
                  if (next) onSelectAll();
                }}
                label={allLabel}
                className="min-w-0 flex-1 py-1"
              />
            </div>

            <div className="my-1 border-t border-border" />

            {airlines.map((airline) => {
              const checked = checkedIds.includes(airline.id);
              return (
                <div
                  key={airline.id}
                  className="flex items-center gap-1.5 rounded-md pr-1 pl-2 hover:bg-sunken"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => onToggle(airline.id)}
                    label={airline.name}
                    className="min-w-0 flex-1 py-1"
                  />
                  <button
                    type="button"
                    aria-label={fill(onlyAria, { airline: airline.name })}
                    onClick={() => onOnly(airline.id)}
                    className="shrink-0 rounded-md px-2.5 py-1.5 text-sm font-bold text-fg-muted transition-colors duration-150 hover:text-fg"
                  >
                    {onlyLabel}
                  </button>
                </div>
              );
            })}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
