"use client";

/** Grey placeholders in the shape of the team rows, shown while the list of people is loading. */
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

const PLACEHOLDER_ROWS = ["first", "second", "third", "fourth"] as const;

export function TeamTableSkeleton() {
  const t = useT();

  return (
    <div role="status">
      <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
      {PLACEHOLDER_ROWS.map((row) => (
        <div key={row} className="-mt-px flex items-center gap-3 border-t border-border px-4 py-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
          <Skeleton className="h-10 w-40 rounded-full" />
        </div>
      ))}
    </div>
  );
}
