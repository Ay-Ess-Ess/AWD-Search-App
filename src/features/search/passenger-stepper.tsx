"use client";

/** The "TRAVELLERS − 1 +" stepper of the search panel. */
import { useT } from "@/i18n";

const MIN_PASSENGERS = 1;
const MAX_PASSENGERS = 9;

const STEP_BUTTON_CLASSES =
  "grid size-11 place-items-center rounded-md border border-border bg-bg text-xl text-fg transition-colors duration-150 not-disabled:hover:border-fg disabled:cursor-not-allowed disabled:opacity-35";

export function PassengerStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (passengers: number) => void;
}) {
  const t = useT();

  return (
    <div role="group" aria-label={t.search.form.passengers} className="flex items-center gap-2.5">
      <span aria-hidden="true" className="label-caps">
        {t.search.form.passengers}
      </span>
      <button
        type="button"
        aria-label={t.search.form.fewerPassengers}
        disabled={value <= MIN_PASSENGERS}
        onClick={() => onChange(Math.max(MIN_PASSENGERS, value - 1))}
        className={STEP_BUTTON_CLASSES}
      >
        <span aria-hidden="true">−</span>
      </button>
      {/* Read out after each change, so the new number is heard without moving focus. */}
      <span
        aria-live="polite"
        className="min-w-3.5 text-center font-mono text-lg font-bold tabular-nums"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={t.search.form.morePassengers}
        disabled={value >= MAX_PASSENGERS}
        onClick={() => onChange(Math.min(MAX_PASSENGERS, value + 1))}
        className={STEP_BUTTON_CLASSES}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
