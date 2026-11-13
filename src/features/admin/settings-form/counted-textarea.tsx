"use client";

/**
 * A multi-line text field with a live character count under it
 * ("12 of 120 characters"). Used for the overlay message, the notice banner
 * and the disclaimer.
 */
import { useId } from "react";

import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { fill } from "@/i18n";

export function CountedTextarea({
  label,
  hint,
  error,
  value,
  onChange,
  maxLength,
  countTemplate,
  readOnly = false,
  rows = 3,
}: {
  label: string;
  hint: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  /** The longest text that can be saved. */
  maxLength: number;
  /** A text with {count} and {max}, for example "{count} of {max} characters". */
  countTemplate: string;
  readOnly?: boolean;
  rows?: number;
}) {
  const countId = useId();

  return (
    <div className="flex flex-col gap-1">
      <Field label={label} hint={hint} error={error}>
        {(control) => {
          // The count is read out after the hint when the field gets focus.
          const fieldDescription = control["aria-describedby"];
          const describedBy =
            fieldDescription === undefined ? countId : `${fieldDescription} ${countId}`;

          return (
            // The browser's own maxLength is not used on purpose: it would cut
            // off a pasted text without a word. The person sees the count go
            // over the limit and the "too long" message instead.
            <Textarea
              {...control}
              aria-describedby={describedBy}
              rows={rows}
              value={value}
              readOnly={readOnly}
              onChange={(event) => onChange(event.target.value)}
            />
          );
        }}
      </Field>
      <p id={countId} className="text-sm text-fg-muted tabular-nums">
        {fill(countTemplate, { count: value.length, max: maxLength })}
      </p>
    </div>
  );
}
