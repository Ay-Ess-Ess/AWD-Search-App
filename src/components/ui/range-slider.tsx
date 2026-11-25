"use client";

/**
 * A slider with two thumbs for a low–high range (the total-time and
 * connection-time filters above the live results).
 *
 * It is two real `<input type="range">` laid over one track, so the keyboard
 * (arrows, Home, End), touch and screen readers treat each thumb like an
 * ordinary slider. The thumbs cannot cross: each is kept at least one step
 * from the other. The parent holds the value and the bounds.
 */
import { useId } from "react";

import { cn } from "@/lib/cn";

export interface SliderRange {
  min: number;
  max: number;
}

const THUMB =
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-fg [&::-webkit-slider-thumb]:shadow [&::-webkit-slider-thumb]:cursor-pointer " +
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-fg [&::-moz-range-thumb]:cursor-pointer";
const TRACK =
  "[&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:bg-transparent [&::-moz-range-track]:h-1 [&::-moz-range-track]:bg-transparent";

export function RangeSlider({
  label,
  bounds,
  value,
  onChange,
  step = 1,
  format,
  className,
}: {
  /** Names the pair of thumbs for screen readers, e.g. "Total time". */
  label: string;
  /** The lowest and highest the thumbs can reach. */
  bounds: SliderRange;
  value: SliderRange;
  onChange: (value: SliderRange) => void;
  step?: number;
  /** Turns a value into the words shown on screen and read out, e.g. 390 → "6h 30m". */
  format: (value: number) => string;
  className?: string;
}) {
  const headingId = useId();
  const span = Math.max(bounds.max - bounds.min, 1);
  const leftPct = ((value.min - bounds.min) / span) * 100;
  const rightPct = ((value.max - bounds.min) / span) * 100;

  function setMin(next: number) {
    onChange({ min: Math.min(next, value.max - step), max: value.max });
  }
  function setMax(next: number) {
    onChange({ min: value.min, max: Math.max(next, value.min + step) });
  }

  // When the low thumb is in the right half it sits under the high thumb, so
  // lift it above to keep it grabbable; otherwise the high thumb stays on top.
  const lowOnTop = value.min >= (bounds.min + bounds.max) / 2;
  const inputClasses = cn(
    "pointer-events-none absolute inset-x-0 top-1/2 m-0 h-4 w-full -translate-y-1/2 appearance-none bg-transparent outline-none focus-visible:outline-none",
    THUMB,
    TRACK,
  );

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span id={headingId} className="label-caps">
          {label}
        </span>
        <span className="font-mono text-sm font-semibold text-fg tabular-nums">
          {format(value.min)} – {format(value.max)}
        </span>
      </div>
      <div className="relative h-4">
        {/* The rail, and the ink-filled part between the two thumbs. */}
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-fg"
          style={{ left: `${leftPct}%`, right: `${100 - rightPct}%` }}
        />
        <input
          type="range"
          aria-label={`${label} (minimum)`}
          aria-describedby={headingId}
          aria-valuetext={format(value.min)}
          min={bounds.min}
          max={bounds.max}
          step={step}
          value={value.min}
          onChange={(event) => setMin(Number(event.target.value))}
          className={cn(inputClasses, lowOnTop ? "z-20" : "z-10")}
        />
        <input
          type="range"
          aria-label={`${label} (maximum)`}
          aria-describedby={headingId}
          aria-valuetext={format(value.max)}
          min={bounds.min}
          max={bounds.max}
          step={step}
          value={value.max}
          onChange={(event) => setMax(Number(event.target.value))}
          className={cn(inputClasses, lowOnTop ? "z-10" : "z-20")}
        />
      </div>
    </div>
  );
}
