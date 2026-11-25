"use client";

/**
 * A dropdown list in the Milepost design (the Cabin menu of the search form):
 * a box that shows the chosen option, and a white panel of options, each with
 * an optional second line and a check mark on the chosen one.
 *
 * It is built on Base UI Select, which follows the WAI-ARIA listbox pattern:
 * Enter, Space and the arrow keys open it, the arrow keys and typed letters
 * move through it, Enter chooses and Escape closes.
 */
import { Select as BaseSelect } from "@base-ui/react/select";

import {
  compactBoxClasses,
  FIELD_BOX_LABEL_CLASSES,
  FIELD_BOX_VALUE_CLASSES,
  fieldBoxClasses,
  POPUP_PANEL_CLASSES,
  type ControlAppearance,
} from "@/components/ui/field-box";
import { cn } from "@/lib/cn";

export interface DropdownOption {
  value: string;
  label: string;
  /** A quieter second line under the label. */
  description?: string;
  disabled?: boolean;
}

export interface DropdownProps {
  value: string;
  onValueChange: (value: string) => void;
  options: ReadonlyArray<DropdownOption>;
  /**
   * "field" is the big search-form box with `label` inside it. "box" is a
   * 44px box for admin forms; its label comes from a `<Field>` around it.
   */
  appearance?: ControlAppearance;
  /** The label inside a "field" box. */
  label?: string;
  /** Shown while no option is chosen. */
  placeholder?: string;
  align?: "start" | "end";
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  "aria-label"?: string;
}

export function Dropdown({
  value,
  onValueChange,
  options,
  appearance = "box",
  label,
  placeholder,
  align = "start",
  disabled = false,
  id,
  className,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
}: DropdownProps) {
  const invalid = ariaInvalid === true;
  const chosen = options.find((option) => option.value === value);
  const shownText = chosen?.label ?? placeholder ?? "";

  const arrow = (
    <span aria-hidden="true" className="text-[12px] font-normal text-fg-muted">
      ▾
    </span>
  );

  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next);
      }}
      items={options.map((option) => ({ value: option.value, label: option.label }))}
      disabled={disabled}
      modal={false}
    >
      <BaseSelect.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid ? true : undefined}
        className={(state) =>
          cn(
            appearance === "field"
              ? fieldBoxClasses({ open: state.open, invalid })
              : compactBoxClasses({ open: state.open, invalid }),
            "cursor-pointer",
            className,
          )
        }
      >
        {appearance === "field" ? (
          <>
            <span className={FIELD_BOX_LABEL_CLASSES}>{label}</span>
            <span className={FIELD_BOX_VALUE_CLASSES}>
              <span className={cn("truncate", chosen === undefined && "text-fg-muted")}>
                {shownText}
              </span>
              {arrow}
            </span>
          </>
        ) : (
          <>
            <span className={cn("truncate", chosen === undefined && "text-fg-muted")}>
              {shownText}
            </span>
            {arrow}
          </>
        )}
      </BaseSelect.Trigger>

      <BaseSelect.Portal>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          align={align}
          sideOffset={8}
          className="z-50"
          // In the search form, keep the menu below the field (shifting it to
          // stay on screen) rather than flipping it up over the heading.
          collisionAvoidance={appearance === "field" ? { side: "shift" } : undefined}
        >
          <BaseSelect.Popup
            className={cn(
              POPUP_PANEL_CLASSES,
              "w-[max(var(--anchor-width),250px)] max-w-[calc(100vw-28px)] p-1.5",
            )}
          >
            <BaseSelect.List className="max-h-[min(22.5rem,var(--available-height))] overflow-y-auto">
              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-left outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-45 data-highlighted:bg-sunken data-selected:bg-sunken",
                    option.description !== undefined && "min-h-[52px]",
                  )}
                >
                  <span className="min-w-0">
                    <BaseSelect.ItemText className="block text-base font-bold">
                      {option.label}
                    </BaseSelect.ItemText>
                    {option.description !== undefined ? (
                      <span className="block text-xs text-fg-muted">{option.description}</span>
                    ) : null}
                  </span>
                  <BaseSelect.ItemIndicator aria-hidden="true" className="text-base font-extrabold">
                    ✓
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
