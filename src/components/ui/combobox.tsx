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
import { Fragment, type FocusEvent, type ReactNode } from "react";

import {
  FIELD_BOX_LABEL_CLASSES,
  fieldBoxClasses,
  POPUP_PANEL_CLASSES,
  type ControlAppearance,
} from "@/components/ui/field-box";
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
  /**
   * "field" is the big search-form box with `label` inside it, as in the
   * design. "box" is a 44px input; its label comes from a `<Field>`.
   */
  appearance?: ControlAppearance;
  /** The label inside a "field" box. */
  label?: string;
  /** An element on the right inside a "field" box, e.g. the swap button. */
  trailing?: ReactNode;
  /** Items that are listed but cannot be chosen (greyed out). */
  isItemDisabled?: (item: Item) => boolean;
  /**
   * A small caps header rendered above an item that begins a group (e.g. a
   * city's name above its airports). Return undefined for items that do not
   * start a group. The header is presentational and cannot be focused.
   */
  groupLabel?: (item: Item) => ReactNode;
  /** The small title at the top of the list, e.g. "Matching airports". */
  listTitle?: string;
  /** The text at the top right of the list, e.g. "2 results". */
  listCount?: string;
  /** The text shown when nothing matches, in two lines: a title and a hint. */
  emptyHint?: string;
  /** Shows the "↑↓ move · Enter select · Esc close" line under the list. */
  showKeyHints?: boolean;
}

const STATUS_ROW_CLASSES = "px-3 py-1.5 text-sm text-fg-muted";

/** Selects the text when the field gets focus, so typing replaces the airport that was there. */
function selectAllOnFocus(event: FocusEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  // After the browser has placed the cursor, or it would undo the selection.
  window.setTimeout(() => input.select(), 0);
}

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
  appearance = "box",
  label,
  trailing,
  isItemDisabled,
  groupLabel,
  listTitle,
  listCount,
  emptyHint,
  showKeyHints = false,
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
      // Clicking into the field shows the list again (the design opens it on focus).
      openOnInputClick
      onOpenChange={handleOpenChange}
      disabled={disabled}
    >
      {/*
        The box around the input carries the border, and shows the focus with
        an ink border (the design's focus style): the label, the icon and the
        swap button sit inside the box.
      */}
      {appearance === "field" ? (
        <BaseAutocomplete.InputGroup
          className={cn(
            fieldBoxClasses({ invalid: showAsInvalid }),
            "has-[:focus]:border-fg",
            disabled && "cursor-not-allowed opacity-50",
          )}
        >
          {label !== undefined ? (
            <label htmlFor={id} className={FIELD_BOX_LABEL_CLASSES}>
              {label}
            </label>
          ) : null}
          <BaseAutocomplete.Input
            id={id}
            placeholder={placeholder}
            aria-label={ariaLabel}
            aria-describedby={ariaDescribedBy}
            aria-invalid={showAsInvalid ? true : undefined}
            onFocus={selectAllOnFocus}
            className={cn(
              "w-full bg-transparent pt-[3px] text-lg leading-snug font-bold text-fg outline-none placeholder:font-semibold placeholder:text-fg-muted disabled:cursor-not-allowed",
              trailing !== undefined && "pr-11",
            )}
          />
          {trailing}
        </BaseAutocomplete.InputGroup>
      ) : (
        <BaseAutocomplete.InputGroup
          className={cn(
            "flex min-h-11 w-full items-center gap-2 rounded-md border bg-bg px-3 text-base font-semibold text-fg transition-colors duration-150 has-[:focus]:border-fg",
            showAsInvalid ? "border-warning" : "border-border",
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
            className="h-full min-h-10 min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:font-medium placeholder:text-fg-subtle disabled:cursor-not-allowed"
          />
        </BaseAutocomplete.InputGroup>
      )}

      <BaseAutocomplete.Portal>
        <BaseAutocomplete.Positioner
          align="start"
          sideOffset={8}
          className="z-50"
          // The search-form boxes sit near the top of the page: keep the list
          // below the field (shifting it to stay on screen) instead of letting
          // it flip up over the heading when space below is tight.
          collisionAvoidance={appearance === "field" ? { side: "shift" } : undefined}
        >
          <BaseAutocomplete.Popup
            aria-busy={loading ? true : undefined}
            className={cn(
              POPUP_PANEL_CLASSES,
              "w-[max(var(--anchor-width),340px)] max-w-[calc(100vw-28px)] overflow-hidden",
              // A safety net for the rare case where the content disappears
              // while the popup is open (the text is replaced by spaces).
              !popupHasContent && "hidden",
            )}
          >
            {listTitle !== undefined ? (
              <div
                aria-hidden="true"
                className="label-caps flex justify-between gap-2.5 border-b border-border px-3.5 py-2.5"
              >
                <span>{listTitle}</span>
                <span>{listCount}</span>
              </div>
            ) : null}
            <div className="max-h-[300px] overflow-y-auto p-1.5">
              {/* Status and Empty stay mounted and only their content changes: that is how screen readers notice the change. */}
              <BaseAutocomplete.Status>
                {loading ? <div className={STATUS_ROW_CLASSES}>{t.ui.loading}</div> : null}
              </BaseAutocomplete.Status>
              <BaseAutocomplete.Empty>
                {showEmptyText ? (
                  emptyHint !== undefined ? (
                    <div className="px-3 py-[22px] text-center">
                      <div className="font-bold">{emptyText ?? t.ui.noMatches}</div>
                      <div className="mt-0.5 text-sm text-fg-muted">{emptyHint}</div>
                    </div>
                  ) : (
                    <div className={STATUS_ROW_CLASSES}>{emptyText ?? t.ui.noMatches}</div>
                  )
                ) : null}
              </BaseAutocomplete.Empty>
              <BaseAutocomplete.List>
                {(item: Item) => {
                  const header = groupLabel?.(item);
                  return (
                    <Fragment key={itemKey(item)}>
                      {header !== undefined && header !== null ? (
                        <div role="presentation" className="label-caps px-3.5 pt-2.5 pb-1">
                          {header}
                        </div>
                      ) : null}
                      <BaseAutocomplete.Item
                        value={item}
                        disabled={isItemDisabled?.(item) ?? false}
                        // Runs for a mouse click and for Enter on the highlighted
                        // item. Base UI then writes the item's label into the input.
                        onClick={() => onValueChange(item)}
                        // Base UI also chooses an item when the mouse button is
                        // pressed somewhere else and released over it. That path
                        // never calls onClick, so the parent would keep its old
                        // value while the input shows the new label. Switching
                        // it off leaves the plain click as the only mouse gesture.
                        onMouseUp={(event) => event.preventBaseUIHandler()}
                        className="group cursor-pointer rounded-md px-2 py-[7px] text-base select-none data-disabled:cursor-not-allowed data-disabled:opacity-45 data-highlighted:bg-sunken"
                      >
                        {renderItem !== undefined ? renderItem(item) : itemLabel(item)}
                      </BaseAutocomplete.Item>
                    </Fragment>
                  );
                }}
              </BaseAutocomplete.List>
            </div>
            {showKeyHints ? (
              <div
                aria-hidden="true"
                className="flex flex-wrap gap-3.5 border-t border-border px-3.5 py-2 text-xs text-fg-muted"
              >
                <span>
                  <b className="text-fg">↑↓</b> {t.ui.keys.move}
                </span>
                <span>
                  <b className="text-fg">Enter</b> {t.ui.keys.select}
                </span>
                <span>
                  <b className="text-fg">Esc</b> {t.ui.keys.close}
                </span>
              </div>
            ) : null}
          </BaseAutocomplete.Popup>
        </BaseAutocomplete.Positioner>
      </BaseAutocomplete.Portal>
    </BaseAutocomplete.Root>
  );
}
