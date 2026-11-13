import { Skeleton } from "@/components/ui/skeleton";

/**
 * Placeholders shown while a page is loading. The page skeletons below are
 * what the server sends in place of each screen (see `SessionGate`).
 */

/** The outline of the search page: the top bar and a screen. */
export function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-hidden="true">
      <div className="border-b border-border px-[clamp(14px,3vw,28px)]">
        <div className="mx-auto flex h-14 w-full max-w-[1120px] items-center gap-4">
          <Skeleton className="h-6 w-28" />
        </div>
      </div>
      <ScreenSkeleton />
    </div>
  );
}

/** The outline of the search page: the headline and the search panel. */
export function ScreenSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-[1120px] space-y-4 px-[clamp(14px,3vw,28px)] pt-[clamp(22px,4.5vw,52px)]"
      aria-hidden="true"
    >
      <Skeleton className="h-14 w-80 max-w-full" />
      <Skeleton className="h-14 w-64 max-w-full" />
      <Skeleton className="h-5 w-96 max-w-full" />
      <Skeleton className="h-64 w-full rounded-panel" />
    </div>
  );
}

/** The outline of a screen's content, for places that already provide the column (admin pages). */
export function ContentSkeleton() {
  return (
    <div className="space-y-3.5" aria-hidden="true">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-80 max-w-full" />
      <Skeleton className="h-28 w-full rounded-lg" />
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  );
}
