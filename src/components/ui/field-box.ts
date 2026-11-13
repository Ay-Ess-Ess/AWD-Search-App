/**
 * The look of the big field boxes of the search form (From, To, Date,
 * Cabin): the label in small capitals inside the box and the value in large
 * bold text under it. Shared by the airport combobox, the date picker and
 * the dropdown, so the four boxes line up exactly.
 */
import { cn } from "@/lib/cn";

export type ControlAppearance = "field" | "box";

/** The box itself. `open` draws the ink border the design uses while a list is open. */
export function fieldBoxClasses(options: { open?: boolean; invalid?: boolean }): string {
  return cn(
    "relative block min-h-16 w-full rounded-field border bg-bg px-3 py-[9px] text-left text-fg transition-colors duration-150 focus-visible:border-fg focus-visible:outline-none",
    options.open ? "border-fg" : options.invalid ? "border-warning" : "border-border",
  );
}

/** A 44px box like a text input, for the same controls in admin forms and filters. */
export function compactBoxClasses(options: { open?: boolean; invalid?: boolean }): string {
  return cn(
    "flex min-h-11 w-full items-center justify-between gap-2 rounded-md border bg-bg px-3 text-left text-base font-semibold text-fg transition-colors duration-150 hover:border-fg focus-visible:border-fg focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45",
    options.open ? "border-fg" : options.invalid ? "border-warning" : "border-border",
  );
}

export const FIELD_BOX_LABEL_CLASSES = "label-caps block";
export const FIELD_BOX_VALUE_CLASSES =
  "flex items-center justify-between gap-2 pt-[3px] text-lg leading-snug font-bold";

/** The design's pop-up panel: white, rounded, with a soft shadow. */
export const POPUP_PANEL_CLASSES =
  "rounded-xl border border-border bg-surface text-fg shadow-lg transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0";
