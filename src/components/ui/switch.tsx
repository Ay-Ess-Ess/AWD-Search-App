"use client";

/**
 * An on/off switch for a setting that takes effect at once.
 *
 * The switch has no visible text of its own: the row it sits in shows the
 * label, and `label` gives the same name to screen readers.
 */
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

// The design: an ink track when on, a line-coloured track when off, and a
// white knob that slides across (so the state shows by position too).
const TRACK_SIZE_CLASSES: Record<"md" | "lg", string> = {
  md: "h-6 w-10 p-[3px]",
  lg: "h-8 w-14 p-[3px]",
};

const THUMB_SIZE_CLASSES: Record<"md" | "lg", string> = {
  md: "size-[18px]",
  lg: "size-[26px]",
};

const THUMB_ON_CLASSES: Record<"md" | "lg", string> = {
  md: "translate-x-4",
  lg: "translate-x-6",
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
        "inline-flex shrink-0 items-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        TRACK_SIZE_CLASSES[size],
        // Off is the grey of the lines plus a darker outline, so the empty
        // track can still be made out against the white panel.
        checked ? "bg-fg" : "bg-border shadow-[inset_0_0_0_1px_var(--mp-fg-muted)]",
        className,
      )}
    >
      <span
        className={cn(
          "block rounded-full bg-surface transition-transform duration-150",
          THUMB_SIZE_CLASSES[size],
          checked ? THUMB_ON_CLASSES[size] : "translate-x-0",
        )}
      />
    </button>
  );
}
