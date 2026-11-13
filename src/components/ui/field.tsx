"use client";

/**
 * A form field: a label above a control, with an optional hint and error
 * message below it.
 *
 * The control is passed as a function. Field gives that function the id and
 * ARIA attributes the control must spread, which is what connects the label,
 * the hint and the error to the control for screen readers:
 *
 *   <Field label="Email" error={emailError}>
 *     {(control) => <Input {...control} type="email" />}
 *   </Field>
 */
import { useId, type ReactNode } from "react";

import { cn } from "@/lib/cn";

/** What the control inside a Field must spread onto its element. */
export interface FieldControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

export interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  /** Keeps the label for screen readers but hides it on screen. */
  hideLabel?: boolean;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}

export function Field({ label, hint, error, hideLabel = false, className, children }: FieldProps) {
  const controlId = useId();
  const hintId = useId();
  const errorId = useId();

  // The control is described by whichever of the two texts is on screen.
  const describedBy: string[] = [];
  if (hint) describedBy.push(hintId);
  if (error) describedBy.push(errorId);

  const control: FieldControlProps = { id: controlId };
  if (describedBy.length > 0) control["aria-describedby"] = describedBy.join(" ");
  if (error) control["aria-invalid"] = true;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={controlId} className={hideLabel ? "sr-only" : "text-sm font-medium text-fg"}>
        {label}
      </label>
      {children(control)}
      {hint ? (
        <p id={hintId} className="text-sm text-fg-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
