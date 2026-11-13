"use client";

/**
 * Grey placeholders in the shape of a list inside a dashboard card: a wider
 * line with a narrower one under it on the left, a short line on the right.
 */
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

export function CardListSkeleton({ rows }: { rows: number }) {
  const t = useT();
  // The row numbers are only needed as React keys.
  const rowNumbers = Array.from({ length: rows }, (_, index) => index);

  return (
    <div role="status">
      <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
      <div>
        {rowNumbers.map((rowNumber) => (
          <div
            key={rowNumber}
            className="flex items-center justify-between gap-4 border-t border-border py-[9px]"
          >
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
