"use client";

/**
 * A checkbox with its label.
 *
 * It is a real <input type="checkbox">, restyled, so the keyboard, forms and
 * screen readers treat it like any other checkbox. Clicking the label
 * toggles it.
 */
import { useId, type ChangeEvent, type ReactNode } from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  /** A second, quieter line under the label. */
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Checkbox({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id,
  className,
}: CheckboxProps) {
  const generatedId = useId();
  const descriptionId = useId();
  const inputId = id ?? generatedId;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onCheckedChange(event.target.checked);
  }

  return (
    <div className={cn(disabled && "opacity-50", className)}>
      {/* The row is 24px tall so the click target is big enough. */}
      <label
        htmlFor={inputId}
        className={cn(
          "flex items-start gap-2 py-0.5",
          disabled ? "cursor-not-allowed" : "cursor-pointer",
        )}
      >
        <span className="relative mt-0.5 flex size-4 shrink-0">
          <input
            id={inputId}
            type="checkbox"
            checked={checked}
            onChange={handleChange}
            disabled={disabled}
            aria-describedby={description ? descriptionId : undefined}
            // The border is darker than on text inputs: it is all there is to
            // see of an empty checkbox, so it must stand out from the page.
            className="peer size-4 cursor-[inherit] appearance-none rounded-sm border border-fg-subtle bg-surface checked:border-accent checked:bg-accent"
          />
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className="pointer-events-none absolute top-0.5 left-0.5 hidden size-3 text-on-accent peer-checked:block"
          />
        </span>
        <span className="min-w-0 text-base text-fg">{label}</span>
      </label>
      {/* Outside the label on purpose: it describes the checkbox but is not part of its name. */}
      {description ? (
        <p id={descriptionId} className="pl-6 text-sm text-fg-muted">
          {description}
        </p>
      ) : null}
    </div>
  );
}
