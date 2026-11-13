/**
 * The button of the UI kit, plus two links that look exactly like it.
 *
 * `buttonClasses` holds the look in one place, so a <button>, an internal
 * link and an external link can never drift apart.
 */
import type { ComponentProps, ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";

import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Disables the button and shows a spinner while work is in progress. */
  loading?: boolean;
  /** An icon shown before the label. */
  iconLeft?: ReactNode;
}

const BASE_CLASSES =
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border font-medium whitespace-nowrap select-none transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

// Every variant has a border (sometimes transparent) so all buttons are the
// same height and line up in a row.
// The hover colour is behind "not-disabled:" so a disabled button does not
// light up under the pointer. Links are never disabled, so they always get it.
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-accent text-on-accent not-disabled:hover:bg-accent-hover",
  secondary: "border-border-strong bg-surface text-fg not-disabled:hover:bg-sunken",
  ghost: "border-transparent bg-transparent text-fg not-disabled:hover:bg-sunken",
  danger: "border-border-strong bg-surface text-danger not-disabled:hover:bg-danger-soft",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-sm",
  md: "h-8 px-3 text-base",
};

/** The class names of a button. Use it to make another element look like one. */
export function buttonClasses(
  options: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {},
): string {
  const { variant = "secondary", size = "md", className } = options;
  return cn(BASE_CLASSES, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className);
}

/**
 * The small ring shown while a button is loading. It is decorative:
 * `aria-busy` on the button is what tells screen readers about the wait.
 */
function ButtonSpinner() {
  return (
    <span
      aria-hidden="true"
      className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

export function Button({
  variant,
  size,
  loading = false,
  iconLeft,
  className,
  disabled,
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading ? true : undefined}
      className={buttonClasses({ variant, size, className })}
      {...rest}
    >
      {/* The spinner takes the icon's place and the label stays, so the width does not jump. */}
      {loading ? <ButtonSpinner /> : iconLeft}
      {children}
    </button>
  );
}

/** A link to a page inside the site that looks like a button. */
export function ButtonLink({
  href,
  variant,
  size,
  className,
  iconLeft,
  children,
}: {
  href: Route;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
  iconLeft?: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClasses({ variant, size, className })}>
      {iconLeft}
      {children}
    </Link>
  );
}

/** A link to another website that looks like a button. It opens in a new tab. */
export function ExternalButtonLink({
  variant,
  size,
  iconLeft,
  className,
  children,
  ...rest
}: ComponentProps<"a"> & { variant?: ButtonVariant; size?: ButtonSize; iconLeft?: ReactNode }) {
  return (
    <a
      {...rest}
      // Set after the spread on purpose: "noopener noreferrer" stops the new
      // tab from reaching back into this one, so callers must not undo it.
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClasses({ variant, size, className })}
    >
      {iconLeft}
      {children}
    </a>
  );
}
