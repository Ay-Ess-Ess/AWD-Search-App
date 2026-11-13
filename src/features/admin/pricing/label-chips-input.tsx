"use client";

/**
 * The "Award labels" field of the rule editor: a text box where Enter or a
 * comma turns what was typed into a chip, and every chip can be removed.
 */
import { X } from "lucide-react";
import { useRef, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { fill, useT } from "@/i18n";
import { addLabels, type RuleFormValues } from "./rule-form";

export function LabelChipsInput({
  labels,
  pendingLabel,
  error,
  onChange,
}: {
  labels: readonly string[];
  /** The text in the box that is not a chip yet. */
  pendingLabel: string;
  error?: string;
  onChange: (changes: Partial<RuleFormValues>) => void;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);

  function addPendingLabel() {
    onChange({ labels: addLabels(labels, pendingLabel), pendingLabel: "" });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" && event.key !== ",") return;
    // Enter would save the whole rule and the comma would end up in the box.
    event.preventDefault();
    addPendingLabel();
  }

  function removeLabel(labelToRemove: string) {
    onChange({ labels: labels.filter((label) => label !== labelToRemove) });
    // The chip's button disappears with the chip. Without this the keyboard
    // focus would be lost; the box is where the person most likely goes next.
    inputRef.current?.focus();
  }

  return (
    <Field
      label={t.adminPricing.editor.labels}
      hint={t.adminPricing.editor.labelsHint}
      error={error}
    >
      {(control) => (
        <div className="space-y-2">
          {labels.length > 0 ? (
            <ul aria-label={t.adminPricing.editor.labelsAdded} className="flex flex-wrap gap-1.5">
              {labels.map((label) => (
                <li
                  key={label}
                  className="inline-flex max-w-full items-center gap-1 rounded-sm border border-border bg-sunken py-0.5 pr-0.5 pl-2 text-sm text-fg"
                >
                  <span className="min-w-0 break-words">{label}</span>
                  <button
                    type="button"
                    aria-label={fill(t.adminPricing.editor.removeLabel, { label })}
                    onClick={() => removeLabel(label)}
                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-fg-muted hover:bg-surface hover:text-fg"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="flex gap-2">
            <Input
              {...control}
              ref={inputRef}
              value={pendingLabel}
              placeholder={t.adminPricing.editor.labelsPlaceholder}
              onChange={(event) => onChange({ pendingLabel: event.target.value })}
              onKeyDown={handleKeyDown}
            />
            <Button onClick={addPendingLabel} disabled={pendingLabel.trim() === ""}>
              {t.adminPricing.editor.addLabel}
            </Button>
          </div>
        </div>
      )}
    </Field>
  );
}
