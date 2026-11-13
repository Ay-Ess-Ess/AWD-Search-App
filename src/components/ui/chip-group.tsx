"use client";

/**
 * A row of round chips where exactly one is chosen: the airline, cabin and
 * role choices of the admin panel, and the filters above its lists.
 *
 * The chosen chip is filled with ink. To assistive technology the row is a
 * radio group, with the same keyboard rules as `SegmentedControl`.
 */
import { useRef, type KeyboardEvent } from "react";

import { indexAfterKey } from "@/components/ui/segmented-control";
import { cn } from "@/lib/cn";

export interface ChipOption {
  value: string;
  label: string;
  /** A number shown after the label, e.g. how many searches a person made. */
  count?: number;
}

const SIZE_CLASSES: Record<"sm" | "md", string> = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-10 px-[13px] text-sm",
};

export function ChipGroup({
  label,
  value,
  onValueChange,
  options,
  size = "md",
  className,
}: {
  /** Names the group for screen readers. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: ReadonlyArray<ChipOption>;
  size?: "sm" | "md";
  className?: string;
}) {
  const groupRef = useRef<HTMLDivElement>(null);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const tabStopIndex = selectedIndex === -1 ? 0 : selectedIndex;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    const nextIndex = indexAfterKey(event.key, currentIndex, options.length);
    if (nextIndex === null) return;
    event.preventDefault();

    const nextOption = options[nextIndex];
    if (nextOption === undefined) return;
    onValueChange(nextOption.value);
    groupRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIndex]?.focus();
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      className={cn("flex flex-wrap gap-1.5", className)}
    >
      {options.map((option, index) => {
        const selected = index === selectedIndex;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === tabStopIndex ? 0 : -1}
            onClick={() => onValueChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap transition-colors duration-150",
              SIZE_CLASSES[size],
              selected
                ? "border-fg bg-fg text-bg"
                : "border-border bg-transparent text-fg hover:border-fg",
            )}
          >
            {option.label}
            {option.count !== undefined ? (
              <span className={cn("font-mono text-xs font-bold", !selected && "text-fg-muted")}>
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
