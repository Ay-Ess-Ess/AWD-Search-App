"use client";

/**
 * Grey placeholders in the shape of the airlines table, shown while the
 * list of airlines is loading.
 */
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

/** The demo team has three airlines, so three rows keep the page from jumping. */
const PLACEHOLDER_ROWS = ["first", "second", "third"] as const;

export function AirlinesTableSkeleton() {
  const t = useT();

  return (
    <div role="status">
      <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
      <div className="divide-y divide-border">
        {PLACEHOLDER_ROWS.map((row) => (
          <div key={row} className="flex items-center gap-6 px-3 py-3">
            {/* Name and code */}
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-3 w-16" />
            </div>
            {/* Connector */}
            <Skeleton className="hidden h-4 w-24 sm:block" />
            {/* Health */}
            <Skeleton className="hidden h-4 w-40 sm:block" />
            {/* Switch */}
            <Skeleton className="h-8 w-14 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
