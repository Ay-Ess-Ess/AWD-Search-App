"use client";

/**
 * A text input with a list of suggestions under it (the airport picker is
 * built on this).
 *
 * The parent does the searching: it receives every keystroke through
 * `onQueryChange` and passes back the matching `items`. This component only
 * shows them and reports which one was chosen.
 *
 * It is built on Base UI Autocomplete, which follows the WAI-ARIA combobox
 * pattern: typing opens the list, Arrow keys open it and move through it,
 * Enter chooses the highlighted item, Escape closes the list (and clears the
 * text when the list is already closed), Home and End move the text cursor,
 * and Tab leaves the field.
 */
import { Autocomplete as BaseAutocomplete } from "@base-ui/react/autocomplete";
import type { ReactNode } from "react";

import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

export interface ComboboxProps<Item> {
  id?: string;
  /** The matches for the current query. The parent filters; this component does not. */
  items: ReadonlyArray<Item>;
  value: Item | null;
  onValueChange: (item: Item | null) => void;
  /** The text in the input. */
  query: string;
  onQueryChange: (query: string) => void;
  /** A stable, unique id for an item. */
  itemKey: (item: Item) => string;
  /** The text put into the input when an item is chosen. */
  itemLabel: (item: Item) => string;
  /** How an item looks in the list. Defaults to its label. */
  renderItem?: (item: Item) => ReactNode;
  placeholder?: string;
  /** Shown when there is a query and nothing matches. Defaults to "No matches". */
  emptyText?: string;
  loading?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-invalid"?: true;
  /** A small element inside the box, before the text (an icon). */
  leading?: ReactNode;
}

const STATUS_ROW_CLASSES = "px-3 py-1.5 text-sm text-fg-muted";

export function Combobox<Item>({
  id,
  items,
  value,
  onValueChange,
  query,
  onQueryChange,
  itemKey,
  itemLabel,
  renderItem,
  placeholder,
  emptyText,
  loading = false,
  invalid = false,
  disabled = false,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  leading,
}: ComboboxProps<Item>) {
  const t = useT();

  // `<Field>` marks a control as invalid through aria-invalid, so both ways count.
  const showAsInvalid = invalid || ariaInvalid === true;
  const showEmptyText = !loading && items.length === 0 && query.trim() !== "";
  // With nothing to say (no query yet, or the query was cleared) the popup
  // would be an empty box.
  const popupHasContent = loading || showEmptyText || items.length > 0;

  function handleOpenChange(
    nextOpen: boolean,
    details: BaseAutocomplete.Root.OpenChangeEventDetails,
  ) {
    // Typing always gives the popup something to show (matches, the loading
    // row or the "no matches" text), so that way of opening is always allowed.
    if (!nextOpen || details.reason === "input-change") return;
    // Any other way of opening (Arrow Down in an empty field) with nothing to
    // show is refused. An open but invisible popup would tell screen readers
    // the list is expanded and would swallow the next Escape press, which
    // should reach the dialog or drawer around the field.
    if (!popupHasContent) details.cancel();
  }

  function handleTextChange(nextQuery: string, details: BaseAutocomplete.Root.ChangeEventDetails) {
    onQueryChange(nextQuery);
    // Choosing an item also changes the text (to that item's label). The
    // item's own click handler reports the choice, so there is nothing to drop.
    if (details.reason === "item-press") return;
    // Any other edit means the chosen item no longer matches what the input
    // says, so the choice is dropped.
    if (value !== null && nextQuery !== itemLabel(value)) {
      onValueChange(null);
    }
  }

  return (
    <BaseAutocomplete.Root
      items={items}
      value={query}
      onValueChange={handleTextChange}
      // "none" switches off Base UI's own filtering: the parent already did it.
      mode="none"
      itemToStringValue={itemLabel}
      // Enter picks the first match without having to press Arrow Down first.
      autoHighlight
      onOpenChange={handleOpenChange}
      disabled={disabled}
    >
      {/*
        The box around the input carries the border, and the focus outline is
        drawn around it too: the `leading` icon sits inside the box, so an
        outline around only the text part would look broken.
      */}
      <BaseAutocomplete.InputGroup
        className={cn(
          "flex h-8 w-full items-center gap-2 rounded-md border bg-surface px-3 text-base text-fg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
          showAsInvalid ? "border-danger" : "border-border-strong",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        {leading !== undefined ? (
          <span className="flex shrink-0 items-center text-sm text-fg-muted">{leading}</span>
        ) : null}
        <BaseAutocomplete.Input
          id={id}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-invalid={showAsInvalid ? true : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed"
        />
      </BaseAutocomplete.InputGroup>

      <BaseAutocomplete.Portal>
        <BaseAutocomplete.Positioner align="start" sideOffset={4} className="z-50">
          <BaseAutocomplete.Popup
            aria-busy={loading ? true : undefined}
            className={cn(
              "w-[var(--anchor-width)] max-w-[var(--available-width)] rounded-md border border-border bg-surface text-fg shadow-md",
              // A safety net for the rare case where the content disappears
              // while the popup is open (the text is replaced by spaces).
              !popupHasContent && "hidden",
            )}
          >
            <div className="max-h-72 overflow-y-auto py-1">
              {/* Status and Empty stay mounted and only their content changes: that is how screen readers notice the change. */}
              <BaseAutocomplete.Status>
                {loading ? <div className={STATUS_ROW_CLASSES}>{t.ui.loading}</div> : null}
              </BaseAutocomplete.Status>
              <BaseAutocomplete.Empty>
                {showEmptyText ? (
                  <div className={STATUS_ROW_CLASSES}>{emptyText ?? t.ui.noMatches}</div>
                ) : null}
              </BaseAutocomplete.Empty>
              <BaseAutocomplete.List>
                {(item: Item) => (
                  <BaseAutocomplete.Item
                    key={itemKey(item)}
                    value={item}
                    // Runs for a mouse click and for Enter on the highlighted
                    // item. Base UI then writes the item's label into the input.
                    onClick={() => onValueChange(item)}
                    // Base UI also chooses an item when the mouse button is
                    // pressed somewhere else and released over it. That path
                    // never calls onClick, so the parent would keep its old
                    // value while the input shows the new label. Switching
                    // it off leaves the plain click as the only mouse gesture.
                    onMouseUp={(event) => event.preventBaseUIHandler()}
                    className="cursor-default px-3 py-1.5 text-base select-none data-highlighted:bg-accent-soft"
                  >
                    {renderItem !== undefined ? renderItem(item) : itemLabel(item)}
                  </BaseAutocomplete.Item>
                )}
              </BaseAutocomplete.List>
            </div>
          </BaseAutocomplete.Popup>
        </BaseAutocomplete.Positioner>
      </BaseAutocomplete.Portal>
    </BaseAutocomplete.Root>
  );
}
