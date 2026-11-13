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
}

const BOX_CLASSES = "h-8 w-full rounded-md border bg-surface text-base text-fg";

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
  className,
  type = "text",
  ...rest
}: InputProps) {
  const showAsInvalid = isMarkedInvalid(invalid, rest["aria-invalid"]);
  const borderClass = showAsInvalid ? "border-danger" : "border-border-strong";
  const numberClasses = type === "number" ? NUMBER_CLASSES : undefined;

  if (leading === undefined && trailing === undefined) {
    return (
      <input
        type={type}
        {...rest}
        aria-invalid={showAsInvalid ? true : undefined}
        className={cn(
          BOX_CLASSES,
          borderClass,
          "px-3 placeholder:text-fg-subtle disabled:cursor-not-allowed disabled:opacity-50",
          numberClasses,
          className,
        )}
      />
    );
  }

  // With adornments the outer box carries the border, and the focus outline
  // moves to it as well: the adornments sit inside the box, so an outline
  // around only the text part would look broken. The outline is still drawn,
  // with the same colour and width as everywhere else.
  return (
    <div
      className={cn(
        BOX_CLASSES,
        borderClass,
        "flex items-center gap-2 px-3 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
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
          "h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed",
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
        "block min-h-20 w-full resize-y rounded-md border bg-surface px-3 py-1.5 text-base text-fg placeholder:text-fg-subtle disabled:cursor-not-allowed disabled:opacity-50",
        showAsInvalid ? "border-danger" : "border-border-strong",
        className,
      )}
    />
  );
}
