"use client";

/** Grey placeholders in the shape of the search history table, shown while it loads. */
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

const PLACEHOLDER_ROWS = ["first", "second", "third", "fourth", "fifth", "sixth"] as const;

export function HistoryTableSkeleton() {
  const t = useT();

  return (
    <div role="status">
      <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
      <div className="divide-y divide-border">
        {PLACEHOLDER_ROWS.map((row) => (
          <div key={row} className="flex items-center gap-6 px-3 py-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="hidden h-4 flex-1 md:block" />
            <Skeleton className="hidden h-4 flex-1 md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
