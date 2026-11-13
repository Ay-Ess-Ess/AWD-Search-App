/**
 * Text inputs: a single-line Input (with optional adornments inside the box,
 * such as an icon or "miles") and a multi-line Textarea.
 *
 * Both fill the width of their container. To make one narrower, give the
 * container a width.
 */
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface InputProps extends ComponentProps<"input"> {
  /** Marks the value as wrong: red border and aria-invalid. */
  invalid?: boolean;
  /** A small element inside the box, before the text. */
  leading?: ReactNode;
  /** A small element inside the box, after the text. */
  trailing?: ReactNode;
  /** "pill" is the round search box above lists (Audit log, Search history). */
  shape?: "box" | "pill";
}

// The design: a 44px box on the page colour, bold text, and an ink border
// while it has focus (that border is the focus indicator).
const BOX_CLASSES =
  "min-h-11 w-full rounded-md border bg-bg text-base font-semibold text-fg transition-colors duration-150 focus:border-fg focus-visible:outline-none has-[:focus]:border-fg";
const PILL_CLASSES =
  "min-h-10 w-full rounded-full border bg-surface text-[0.875rem] text-fg transition-colors duration-150 focus:border-fg focus-visible:outline-none has-[:focus]:border-fg";

// Number inputs hide the browser's tiny up/down arrows (they are easy to hit
// by accident) and use digits of equal width so amounts line up.
const NUMBER_CLASSES =
  "tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

/** `<Field>` marks a control as invalid through aria-invalid, so both ways count. */
function isMarkedInvalid(
  invalid: boolean | undefined,
  ariaInvalid: ComponentProps<"input">["aria-invalid"],
): boolean {
  return invalid === true || ariaInvalid === true || ariaInvalid === "true";
}

export function Input({
  invalid,
  leading,
  trailing,
  shape = "box",
  className,
  type = "text",
  ...rest
}: InputProps) {
  const showAsInvalid = isMarkedInvalid(invalid, rest["aria-invalid"]);
  const borderClass = showAsInvalid ? "border-warning" : "border-border";
  const boxClasses = shape === "pill" ? PILL_CLASSES : BOX_CLASSES;
  const numberClasses = type === "number" ? NUMBER_CLASSES : undefined;

  if (leading === undefined && trailing === undefined) {
    return (
      <input
        type={type}
        {...rest}
        aria-invalid={showAsInvalid ? true : undefined}
        className={cn(
          boxClasses,
          borderClass,
          shape === "pill" ? "px-3.5" : "px-3",
          "placeholder:font-medium placeholder:text-fg-subtle disabled:cursor-not-allowed disabled:opacity-50",
          numberClasses,
          className,
        )}
      />
    );
  }

  // With adornments the outer box carries the border, so it also shows the
  // focus: the adornments sit inside the box.
  return (
    <div
      className={cn(
        boxClasses,
        borderClass,
        "flex items-center gap-2 px-3 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50",
        className,
      )}
    >
      {leading !== undefined ? (
        <span className="flex shrink-0 items-center text-sm text-fg-muted">{leading}</span>
      ) : null}
      <input
        type={type}
        {...rest}
        aria-invalid={showAsInvalid ? true : undefined}
        className={cn(
          "h-full min-h-10 min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:font-medium placeholder:text-fg-subtle disabled:cursor-not-allowed",
          numberClasses,
        )}
      />
      {trailing !== undefined ? (
        <span className="flex shrink-0 items-center text-sm text-fg-muted">{trailing}</span>
      ) : null}
    </div>
  );
}

export function Textarea({
  invalid,
  className,
  ...rest
}: ComponentProps<"textarea"> & { invalid?: boolean }) {
  const showAsInvalid = isMarkedInvalid(invalid, rest["aria-invalid"]);

  return (
    <textarea
      {...rest}
      aria-invalid={showAsInvalid ? true : undefined}
      className={cn(
        "block min-h-24 w-full resize-y rounded-md border bg-bg px-3 py-2.5 text-base leading-[1.4] text-fg transition-colors duration-150 placeholder:text-fg-subtle focus:border-fg focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        showAsInvalid ? "border-warning" : "border-border",
        className,
      )}
    />
  );
}
