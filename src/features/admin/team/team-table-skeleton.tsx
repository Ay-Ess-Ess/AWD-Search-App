"use client";

/**
 * Grey placeholders in the shape of the team table, shown while the list of
 * people is loading.
 */
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useT } from "@/i18n";

/** A small team is the normal case, so four rows keep the page from jumping much. */
const PLACEHOLDER_ROWS = ["first", "second", "third", "fourth"] as const;

export function TeamTableSkeleton() {
  const t = useT();

  return (
    <div role="status">
      <VisuallyHidden>{t.common.states.loading}</VisuallyHidden>
      <div className="divide-y divide-border">
        {PLACEHOLDER_ROWS.map((row) => (
          <div key={row} className="flex items-center gap-6 px-3 py-3">
            {/* Name */}
            <Skeleton className="h-4 w-32" />
            {/* Email */}
            <Skeleton className="hidden h-4 w-48 sm:block" />
            {/* Role and status */}
            <Skeleton className="hidden h-5 w-20 sm:block" />
            <Skeleton className="hidden h-5 w-16 md:block" />
            {/* The two action buttons, pushed to the right like in the table */}
            <div className="ml-auto flex gap-2">
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-7 w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
