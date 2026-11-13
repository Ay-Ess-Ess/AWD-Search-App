/**
 * A square button that shows only an icon (close, remove, open a menu).
 * An icon has no text, so `label` is required: it names the button for
 * screen readers and appears as a tooltip on hover.
 */
import type { ComponentProps } from "react";

import { cn } from "@/lib/cn";

export interface IconButtonProps extends ComponentProps<"button"> {
  label: string;
  variant?: "ghost" | "secondary";
  size?: "sm" | "md";
}

// The hover colours are behind "not-disabled:" so a disabled button does not
// light up under the pointer.
const VARIANT_CLASSES: Record<"ghost" | "secondary", string> = {
  ghost:
    "border-transparent bg-transparent text-fg-muted not-disabled:hover:bg-sunken not-disabled:hover:text-fg",
  secondary: "border-border-strong bg-surface text-fg not-disabled:hover:bg-sunken",
};

const SIZE_CLASSES: Record<"sm" | "md", string> = {
  sm: "size-7",
  md: "size-8",
};

export function IconButton({
  label,
  variant = "ghost",
  size = "md",
  className,
  type = "button",
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md border transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
