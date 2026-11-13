"use client";

/**
 * An on/off switch for a setting that takes effect at once.
 *
 * The switch has no visible text of its own: the row it sits in shows the
 * label, and `label` gives the same name to screen readers.
 */
import { Check, Minus } from "lucide-react";

import { cn } from "@/lib/cn";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  /** "lg" is the large switch on the Airlines admin page. */
  size?: "md" | "lg";
  id?: string;
  /** The id of a text near the switch that explains it, e.g. why it is locked. */
  describedBy?: string;
  className?: string;
}

const TRACK_SIZE_CLASSES: Record<"md" | "lg", string> = {
  md: "h-6 w-10",
  lg: "h-8 w-14",
};

const THUMB_SIZE_CLASSES: Record<"md" | "lg", string> = {
  md: "size-5",
  lg: "size-7",
};

// How far the thumb slides: the track width minus the thumb, and minus the
// 1px border and 1px padding on each side.
const THUMB_ON_CLASSES: Record<"md" | "lg", string> = {
  md: "translate-x-4",
  lg: "translate-x-6",
};

const ICON_SIZE_CLASSES: Record<"md" | "lg", string> = {
  md: "size-3",
  lg: "size-4",
};

export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled = false,
  size = "md",
  id,
  describedBy,
  className,
}: SwitchProps) {
  function handleClick() {
    onCheckedChange(!checked);
  }

  // Colour alone must not carry the state, so the thumb also shows a check
  // (on) or a dash (off) and moves from one side to the other.
  const StateIcon = checked ? Check : Minus;

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border p-px transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        TRACK_SIZE_CLASSES[size],
        // The grey of the "off" track is too close to the page to make out on
        // its own, so the track gets a darker outline.
        checked ? "border-accent bg-accent" : "border-fg-subtle bg-border-strong",
        className,
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full bg-surface shadow-sm transition-transform duration-150",
          THUMB_SIZE_CLASSES[size],
          checked ? THUMB_ON_CLASSES[size] : "translate-x-0",
        )}
      >
        <StateIcon
          aria-hidden="true"
          strokeWidth={3}
          className={cn(ICON_SIZE_CLASSES[size], "text-fg")}
        />
      </span>
    </button>
  );
}
