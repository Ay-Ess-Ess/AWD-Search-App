/**
 * One number on a dashboard, in its own tile: a small label, the value in
 * large monospaced digits, and an optional line of context under it.
 */
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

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
    <div className={cn("rounded-lg border border-border bg-surface px-4 py-3.5", className)}>
      <div className="label-caps">{label}</div>
      <div className="mt-1 font-mono text-[clamp(1.5rem,3vw,1.875rem)] leading-tight font-bold tracking-[-0.04em] text-fg">
        {value}
      </div>
      {hint ? <div className="text-sm text-fg-muted">{hint}</div> : null}
    </div>
  );
}
