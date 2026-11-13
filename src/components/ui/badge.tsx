/**
 * A small label for a status or a category ("Admin", "Expired", "New").
 * The text says what it means; the colour is only an extra hint.
 */
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger";

// The tone shows in the soft background and a thin border of the same colour.
// The text stays in the normal text colour: tone-coloured text is too faint
// to read at this size (green on soft green is only 4.4:1 in the light theme,
// below the 4.5:1 that small text needs).
const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "border-border bg-transparent text-fg",
  accent: "border-accent bg-accent text-on-accent",
  success: "border-success/40 bg-success-soft text-fg",
  warning: "border-warning/40 bg-warning-soft text-fg",
  danger: "border-danger/40 bg-danger-soft text-fg",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-2 py-px text-[0.8125rem] leading-[1.35] font-bold whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
