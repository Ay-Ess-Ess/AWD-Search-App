/**
 * One number on a dashboard: a small label, the value in large digits of
 * equal width, and an optional line of context under it.
 */
import type { ReactNode } from "react";

export function Stat({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="text-xs font-medium text-fg-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-fg tabular-nums">{value}</div>
      {hint ? <div className="mt-0.5 text-sm text-fg-muted">{hint}</div> : null}
    </div>
  );
}
