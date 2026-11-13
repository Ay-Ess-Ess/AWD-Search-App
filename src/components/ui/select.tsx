"use client";

/**
 * A dropdown built on the browser's own <select>.
 *
 * The native element is used on purpose: it works with the keyboard, screen
 * readers and phones without any extra code. Only the box is restyled.
 * It fills the width of its container.
 */
import type { ChangeEvent, ComponentProps } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<ComponentProps<"select">, "value" | "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  options: ReadonlyArray<SelectOption>;
  /** Shown while `value` is "". It cannot be picked. */
  placeholder?: string;
  invalid?: boolean;
  /** Named controlSize because a native select already has a "size" attribute. */
  controlSize?: "sm" | "md";
}

const SIZE_CLASSES: Record<"sm" | "md", string> = {
  sm: "min-h-9 pl-3 pr-8 text-sm",
  md: "min-h-11 pl-3 pr-8 text-base",
};

export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  invalid,
  controlSize = "md",
  className,
  ...rest
}: SelectProps) {
  // `<Field>` marks a control as invalid through aria-invalid, so both ways count.
  const ariaInvalid = rest["aria-invalid"];
  const showAsInvalid = invalid === true || ariaInvalid === true || ariaInvalid === "true";

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    onValueChange(event.target.value);
  }

  return (
    <div className={cn("relative w-full", className)}>
      <select
        {...rest}
        value={value}
        onChange={handleChange}
        aria-invalid={showAsInvalid ? true : undefined}
        className={cn(
          "w-full appearance-none truncate rounded-md border bg-bg font-semibold text-fg transition-colors duration-150 hover:border-fg focus:border-fg focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          showAsInvalid ? "border-warning" : "border-border",
          SIZE_CLASSES[controlSize],
        )}
      >
        {placeholder !== undefined ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {/* The arrow is only a picture: clicks pass through it to the select. */}
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-fg-muted"
      />
    </div>
  );
}
