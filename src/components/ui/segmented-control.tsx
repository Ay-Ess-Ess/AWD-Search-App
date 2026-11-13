"use client";

/**
 * A row of buttons where exactly one is chosen, for two to five short
 * options (for example Light / Dark / System).
 *
 * To assistive technology it is a radio group, and it follows the keyboard
 * rules of one: Tab enters the group at the chosen option, the arrow keys
 * move the choice, Home and End jump to the ends.
 */
import { useRef, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";

const CONTAINER_SIZE_CLASSES: Record<"sm" | "md", string> = {
  sm: "h-7",
  md: "h-8",
};

const OPTION_SIZE_CLASSES: Record<"sm" | "md", string> = {
  sm: "px-2 text-sm",
  md: "px-2.5 text-base",
};

/** Which option an arrow key leads to, or null when the key does nothing here. */
function indexAfterKey(key: string, currentIndex: number, optionCount: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (currentIndex + 1) % optionCount;
  if (key === "ArrowLeft" || key === "ArrowUp")
    return (currentIndex - 1 + optionCount) % optionCount;
  if (key === "Home") return 0;
  if (key === "End") return optionCount - 1;
  return null;
}

export function SegmentedControl({
  label,
  value,
  onValueChange,
  options,
  size = "md",
  className,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
  size?: "sm" | "md";
  className?: string;
}) {
  const groupRef = useRef<HTMLDivElement>(null);

  const selectedIndex = options.findIndex((option) => option.value === value);
  // Only one option is reachable with Tab. If nothing is chosen yet, it is the first.
  const tabStopIndex = selectedIndex === -1 ? 0 : selectedIndex;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    const nextIndex = indexAfterKey(event.key, currentIndex, options.length);
    if (nextIndex === null) return;

    // Stop the arrow keys from scrolling the page as well.
    event.preventDefault();

    const nextOption = options[nextIndex];
    if (nextOption === undefined) return;
    onValueChange(nextOption.value);

    // In a radio group the focus moves together with the choice.
    const buttons = groupRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[nextIndex]?.focus();
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-flex items-stretch gap-0.5 rounded-md bg-sunken p-0.5",
        CONTAINER_SIZE_CLASSES[size],
        className,
      )}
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
              "inline-flex flex-1 items-center justify-center rounded-sm border font-medium whitespace-nowrap transition-colors duration-150",
              OPTION_SIZE_CLASSES[size],
              // The chosen option is a raised box with a clearly visible
              // border, so it stands out by shape and not only by colour.
              selected
                ? "border-fg-subtle bg-surface text-fg shadow-sm"
                : "border-transparent text-fg-muted hover:text-fg",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
