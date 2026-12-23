"use client";

/**
 * The date picker of the Milepost design: a box that shows the chosen day
 * ("Thu 10 Dec 2026 ▾") and a calendar panel under it, with weeks starting
 * on Monday, the chosen day in ink and days out of range greyed out.
 *
 * Keyboard: the arrow keys move one day or one week, Page Up and Page Down
 * one month, Home and End to the start and end of the week, Enter or Space
 * chooses, Escape closes. The calendar is a grid of buttons, each named with
 * the full date for screen readers.
 */
import { Popover as BasePopover } from "@base-ui/react/popover";
import { useEffect, useRef, useState, type KeyboardEvent, type Ref, type RefObject } from "react";

import {
  compactBoxClasses,
  FIELD_BOX_LABEL_CLASSES,
  FIELD_BOX_VALUE_CLASSES,
  fieldBoxClasses,
  POPUP_PANEL_CLASSES,
  type ControlAppearance,
} from "@/components/ui/field-box";
import {
  addDays,
  addMonths,
  daysOfMonth,
  formatDayLabel,
  formatMonthTitle,
  formatSpokenDay,
  isDayInRange,
  isValidIsoDate,
  monthOf,
  sameDayInMonth,
  toIsoDate,
  weekdayFromMonday,
} from "@/core/format";
import type { IsoDate } from "@/core/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

export interface DatePickerProps {
  /** The chosen day as "2026-12-10", or "" for none. */
  value: IsoDate | "";
  onValueChange: (value: IsoDate | "") => void;
  /** The first day that can be chosen ("" for no limit). */
  min?: IsoDate | "";
  /** The last day that can be chosen ("" for no limit). */
  max?: IsoDate | "";
  /**
   * "field" is the big search-form box with `label` inside it. "box" is a
   * 44px box for admin forms and filters; its label comes from a `<Field>`.
   */
  appearance?: ControlAppearance;
  /** The label inside a "field" box. */
  label?: string;
  /** Shown while no day is chosen. */
  placeholder?: string;
  /** Adds a "Clear date" button, for optional dates such as filters. */
  clearable?: boolean;
  align?: "start" | "center" | "end";
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  /** The name of a picker without a visible label. The chosen day is added to it. */
  "aria-label"?: string;
  /** Forwarded to the trigger button, so another field can move focus to this box. */
  triggerRef?: Ref<HTMLButtonElement>;
  /**
   * When a day is picked, move focus here instead of back to this box — e.g. the
   * return-date box after the outbound date is chosen. Closing without picking (a
   * tap outside, Escape) still returns focus to this box.
   */
  advanceFocusRef?: RefObject<HTMLElement | null>;
}

/** Moves a day by a key press, or returns null when the key does nothing in the calendar. */
function dayAfterKey(key: string, day: IsoDate): IsoDate | null {
  switch (key) {
    case "ArrowLeft":
      return addDays(day, -1);
    case "ArrowRight":
      return addDays(day, 1);
    case "ArrowUp":
      return addDays(day, -7);
    case "ArrowDown":
      return addDays(day, 7);
    case "PageUp":
      return sameDayInMonth(day, addMonths(monthOf(day), -1));
    case "PageDown":
      return sameDayInMonth(day, addMonths(monthOf(day), 1));
    case "Home":
      return addDays(day, -weekdayFromMonday(day));
    case "End":
      return addDays(day, 6 - weekdayFromMonday(day));
    default:
      return null;
  }
}

/** The day nearest to `day` that can be chosen. */
function clampDay(day: IsoDate, min: IsoDate | "", max: IsoDate | ""): IsoDate {
  if (min !== "" && day < min) return min;
  if (max !== "" && day > max) return max;
  return day;
}

/** The days of a month in rows of seven, with null for the empty cells around them. */
function weeksOf(month: string): Array<Array<IsoDate | null>> {
  const days = daysOfMonth(month);
  const first = days[0];
  const cells: Array<IsoDate | null> = [
    ...Array.from({ length: first === undefined ? 0 : weekdayFromMonday(first) }, () => null),
    ...days,
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: Array<Array<IsoDate | null>> = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  return weeks;
}

export function DatePicker({
  value,
  onValueChange,
  min = "",
  max = "",
  appearance = "box",
  label,
  placeholder,
  clearable = false,
  align = "start",
  disabled = false,
  id,
  className,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
  triggerRef,
  advanceFocusRef,
}: DatePickerProps) {
  const t = useT();
  const texts = t.ui.datePicker;
  const invalid = ariaInvalid === true;

  const [open, setOpen] = useState(false);
  // True only between a day being picked and the calendar closing, so focus moves
  // on to the next field for a pick but returns to this box for Escape or a tap away.
  const pickedRef = useRef(false);
  // The day that has (or will get) keyboard focus in the calendar. It also
  // decides which month is shown. Null while the calendar is closed.
  const [focusDay, setFocusDay] = useState<IsoDate | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const moveFocusRef = useRef(false);

  const hasValue = value !== "" && isValidIsoDate(value);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      // Reading the clock in an event handler is fine; it never runs during render.
      const start = hasValue ? value : clampDay(toIsoDate(new Date()), min, max);
      setFocusDay(start);
    }
  }

  // After a key press moved the focus day, the matching button gets focus.
  useEffect(() => {
    if (!open || focusDay === null || !moveFocusRef.current) return;
    moveFocusRef.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
  }, [open, focusDay]);

  function choose(day: IsoDate) {
    pickedRef.current = true;
    onValueChange(day);
    setOpen(false);
  }

  function handleDayKeyDown(event: KeyboardEvent<HTMLButtonElement>, day: IsoDate) {
    const next = dayAfterKey(event.key, day);
    if (next === null) return;
    event.preventDefault();
    moveFocusRef.current = true;
    setFocusDay(clampDay(next, min, max));
  }

  function showMonth(step: number) {
    if (focusDay === null) return;
    setFocusDay(clampDay(sameDayInMonth(focusDay, addMonths(monthOf(focusDay), step)), min, max));
  }

  const month = focusDay === null ? null : monthOf(focusDay);
  const canGoBack = month !== null && (min === "" || addMonths(month, -1) >= monthOf(min));
  const canGoForward = month !== null && (max === "" || addMonths(month, 1) <= monthOf(max));

  const shownText = hasValue ? formatDayLabel(value) : (placeholder ?? texts.noDate);
  const arrow = (
    <span aria-hidden="true" className="text-[12px] font-normal text-fg-muted">
      ▾
    </span>
  );

  return (
    <BasePopover.Root open={open} onOpenChange={handleOpenChange}>
      <BasePopover.Trigger
        id={id}
        ref={triggerRef}
        disabled={disabled}
        aria-label={ariaLabel === undefined ? undefined : `${ariaLabel}: ${shownText}`}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid ? true : undefined}
        className={cn(
          appearance === "field"
            ? fieldBoxClasses({ open, invalid })
            : compactBoxClasses({ open, invalid }),
          "cursor-pointer tabular-nums",
          className,
        )}
      >
        {appearance === "field" ? (
          <>
            <span className={FIELD_BOX_LABEL_CLASSES}>{label}</span>
            <span className={FIELD_BOX_VALUE_CLASSES}>
              <span className={cn("truncate", !hasValue && "text-fg-muted")}>{shownText}</span>
              {arrow}
            </span>
          </>
        ) : (
          <>
            <span className={cn("truncate", !hasValue && "font-medium text-fg-muted")}>
              {shownText}
            </span>
            {arrow}
          </>
        )}
      </BasePopover.Trigger>

      <BasePopover.Portal>
        <BasePopover.Positioner
          align={align}
          sideOffset={8}
          className="z-50"
          // In the search form, keep the calendar below the field (shifting it
          // to stay on screen) rather than flipping it up over the heading.
          collisionAvoidance={appearance === "field" ? { side: "shift" } : undefined}
        >
          <BasePopover.Popup
            aria-label={texts.choose}
            // Focus starts on the chosen day (or today), not on the month buttons.
            initialFocus={() =>
              gridRef.current?.querySelector<HTMLButtonElement>('[tabindex="0"]') ?? true
            }
            // After a day is picked, hand focus to the next field (e.g. the return
            // date) instead of back to this box; any other close (Escape, a tap
            // away) returns `true` to keep the default — focus back on this box.
            finalFocus={
              advanceFocusRef
                ? () => {
                    const picked = pickedRef.current;
                    pickedRef.current = false;
                    return picked ? (advanceFocusRef.current ?? true) : true;
                  }
                : undefined
            }
            className={cn(POPUP_PANEL_CLASSES, "w-[min(336px,calc(100vw-28px))] p-3")}
          >
            {month !== null && focusDay !== null ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <MonthButton
                    label={texts.previousMonth}
                    disabled={!canGoBack}
                    onClick={() => showMonth(-1)}
                  >
                    ‹
                  </MonthButton>
                  <div aria-live="polite" className="text-base font-extrabold">
                    {formatMonthTitle(month)}
                  </div>
                  <MonthButton
                    label={texts.nextMonth}
                    disabled={!canGoForward}
                    onClick={() => showMonth(1)}
                  >
                    ›
                  </MonthButton>
                </div>

                <div
                  ref={gridRef}
                  role="grid"
                  aria-label={formatMonthTitle(month)}
                  className="mt-2.5"
                >
                  <div role="row" className="grid grid-cols-7 gap-[3px]">
                    {texts.weekdays.map((weekday, index) => (
                      <div
                        key={weekday}
                        role="columnheader"
                        aria-label={texts.weekdaysSpoken[index]}
                        className="pb-0.5 text-center text-[10px] font-bold tracking-[0.06em] text-fg-muted uppercase"
                      >
                        {weekday}
                      </div>
                    ))}
                  </div>
                  {weeksOf(month).map((week) => (
                    <div
                      key={week.find(Boolean) ?? ""}
                      role="row"
                      className="mt-[3px] grid grid-cols-7 gap-[3px]"
                    >
                      {week.map((day, index) =>
                        day === null ? (
                          <div key={`blank-${index}`} role="gridcell" />
                        ) : (
                          <DayCell
                            key={day}
                            day={day}
                            selected={hasValue && day === value}
                            focusable={day === focusDay}
                            outOfRange={!isDayInRange(day, min, max)}
                            onChoose={choose}
                            onKeyDown={handleDayKeyDown}
                          />
                        ),
                      )}
                    </div>
                  ))}
                </div>

                {clearable && hasValue ? (
                  <div className="mt-2.5 flex justify-end border-t border-border pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onValueChange("");
                        setOpen(false);
                      }}
                      className="min-h-9 rounded-md px-2 text-sm font-bold text-fg-muted hover:text-fg"
                    >
                      {texts.clear}
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

function MonthButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-10 place-items-center rounded-md border border-border bg-bg text-lg text-fg transition-colors duration-150 not-disabled:hover:border-fg disabled:cursor-not-allowed disabled:opacity-35"
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}

function DayCell({
  day,
  selected,
  focusable,
  outOfRange,
  onChoose,
  onKeyDown,
}: {
  day: IsoDate;
  selected: boolean;
  focusable: boolean;
  outOfRange: boolean;
  onChoose: (day: IsoDate) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, day: IsoDate) => void;
}) {
  return (
    <div role="gridcell" aria-selected={selected}>
      <button
        type="button"
        data-day={day}
        tabIndex={focusable ? 0 : -1}
        disabled={outOfRange}
        aria-label={formatSpokenDay(day)}
        aria-pressed={selected}
        onClick={() => onChoose(day)}
        onKeyDown={(event) => onKeyDown(event, day)}
        className={cn(
          "grid h-[46px] w-full min-w-0 place-items-center rounded-[9px] border text-[0.875rem] font-bold transition-colors duration-150 disabled:cursor-default disabled:opacity-35",
          selected
            ? "border-fg bg-fg text-bg"
            : "border-transparent bg-transparent text-fg not-disabled:hover:border-fg",
        )}
      >
        {Number(day.slice(8, 10))}
      </button>
    </div>
  );
}
