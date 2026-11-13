"use client";

/**
 * Two ways to show that something is loading:
 * Skeleton is a grey block that stands in for content that is on its way,
 * Spinner is a small turning ring for a short wait.
 */
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

/** Give it a size with className, for example "h-4 w-24". */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-sunken", className)} />;
}

/** `label` is read out by screen readers. Without one it says "Loading…". */
export function Spinner({ label, className }: { label?: string; className?: string }) {
  const t = useT();

  return (
    <span role="status" className={cn("inline-flex items-center", className)}>
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-border-strong border-t-accent"
      />
      <VisuallyHidden>{label ?? t.ui.loading}</VisuallyHidden>
    </span>
  );
}
