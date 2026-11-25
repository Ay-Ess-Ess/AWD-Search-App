"use client";

/**
 * A one-time-code field: single-digit boxes grouped in pairs with a dot
 * between the groups, as on a sign-in screen. It reads as one control — type
 * to fill left to right, paste the whole code into any box, Backspace to step
 * back — and reports the digits entered so far as one string.
 *
 * Built to sit inside a <Field>, so it spreads the id and ARIA that Field
 * hands its control: the id goes on the first box (the label focuses it) and
 * aria-invalid turns every box's border amber, like the other inputs.
 */
import { Fragment, useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import type { FieldControlProps } from "@/components/ui/field";
import { cn } from "@/lib/cn";

function onlyDigits(text: string): string {
  return text.replace(/\D/g, "");
}

export interface OtpInputProps extends FieldControlProps {
  /** The digits entered so far (0…`length` of them). */
  value: string;
  onChange: (value: string) => void;
  /** How many boxes. United's codes are six digits. */
  length?: number;
  /** Boxes per group; a separator sits between the groups. */
  groupSize?: number;
  /** The accessible name each box is announced with. */
  label: string;
  /** Focus the first empty box when the field appears. */
  autoFocus?: boolean;
  disabled?: boolean;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  groupSize = 2,
  label,
  autoFocus = false,
  disabled = false,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
}: OtpInputProps) {
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const clean = onlyDigits(value).slice(0, length);
  const chars = Array.from({ length }, (_, i) => clean[i] ?? "");
  const invalid = ariaInvalid === true;

  function focusBox(index: number) {
    const box = boxes.current[Math.max(0, Math.min(index, length - 1))];
    box?.focus();
    box?.select();
  }

  function setValue(next: string) {
    onChange(onlyDigits(next).slice(0, length));
  }

  function handleChange(index: number, raw: string) {
    const typed = onlyDigits(raw);
    if (typed === "") {
      // The box was emptied: drop it and everything after it (no gaps).
      setValue(clean.slice(0, index));
      return;
    }
    setValue(clean.slice(0, index) + typed);
    focusBox(index + typed.length);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (chars[index] !== "") {
        setValue(clean.slice(0, index)); // clear this box, stay on it
      } else if (index > 0) {
        setValue(clean.slice(0, index - 1)); // step back and clear
        focusBox(index - 1);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusBox(index + 1);
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = onlyDigits(event.clipboardData.getData("text"));
    if (pasted === "") return;
    const next = (clean.slice(0, index) + pasted).slice(0, length);
    setValue(next);
    focusBox(next.length);
  }

  function handleFocus(index: number) {
    // Keep entry left to right: a click past the filled boxes lands on the
    // first empty one instead of leaving a gap.
    if (index > clean.length) focusBox(clean.length);
    else boxes.current[index]?.select();
  }

  const groups: number[][] = [];
  for (let start = 0; start < length; start += groupSize) {
    const group: number[] = [];
    for (let i = start; i < Math.min(start + groupSize, length); i += 1) group.push(i);
    groups.push(group);
  }

  function renderBox(i: number) {
    return (
      <input
        key={i}
        ref={(node) => {
          boxes.current[i] = node;
        }}
        id={i === 0 ? id : undefined}
        type="text"
        inputMode="numeric"
        autoComplete={i === 0 ? "one-time-code" : "off"}
        pattern="[0-9]*"
        maxLength={1}
        disabled={disabled}
        aria-label={`${label}, digit ${i + 1} of ${length}`}
        aria-invalid={invalid ? true : undefined}
        autoFocus={autoFocus && i === clean.length}
        value={chars[i]}
        onChange={(event) => handleChange(i, event.target.value)}
        onKeyDown={(event) => handleKeyDown(i, event)}
        onPaste={(event) => handlePaste(i, event)}
        onFocus={() => handleFocus(i)}
        className={cn(
          "h-12 w-10 rounded-md border bg-bg text-center text-lg font-bold tabular-nums text-fg transition-colors duration-150 focus:border-fg focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          invalid ? "border-warning" : "border-border",
        )}
      />
    );
  }

  return (
    <div role="group" aria-describedby={describedBy} className="flex items-center gap-2.5">
      {groups.map((group, groupIndex) => (
        <Fragment key={group[0]}>
          {groupIndex > 0 ? (
            <span
              aria-hidden="true"
              className="px-0.5 text-lg leading-none text-fg-subtle select-none"
            >
              ·
            </span>
          ) : null}
          <div className="flex gap-1.5">{group.map(renderBox)}</div>
        </Fragment>
      ))}
    </div>
  );
}
