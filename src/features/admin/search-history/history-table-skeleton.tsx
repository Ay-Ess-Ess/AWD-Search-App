"use client";

/** Grey placeholders in the shape of the search history rows, shown while it loads. */
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

const PLACEHOLDER_ROWS = ["first", "second", "third", "fourth", "fifth", "sixth"] as const;

export function HistoryTableSkeleton() {
  const t = useT();

  return (
    <div role="status">
      <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
      {PLACEHOLDER_ROWS.map((row) => (
        <div key={row} className="-mt-px flex items-center gap-4 border-t border-border px-4 py-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="hidden h-4 w-28 sm:block" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}
