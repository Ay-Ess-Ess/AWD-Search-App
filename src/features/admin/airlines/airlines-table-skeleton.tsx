"use client";

/** Grey placeholders in the shape of the airline rows, shown while the list is loading. */
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

const PLACEHOLDER_ROWS = ["first", "second", "third"] as const;

export function AirlinesTableSkeleton() {
  const t = useT();

  return (
    <div role="status">
      <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
      {PLACEHOLDER_ROWS.map((row) => (
        <div
          key={row}
          className="-mt-px flex items-center gap-6 border-t border-border px-4 py-3.5"
        >
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="hidden h-8 w-48 sm:block" />
          <Skeleton className="h-8 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}
