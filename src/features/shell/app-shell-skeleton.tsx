import { Skeleton } from "@/components/ui/skeleton";

/**
 * Placeholders shown while a page is loading. `AppShellSkeleton` (and
 * `ManageShellSkeleton` for /manage) is the only part of a page that is
 * rendered on the server.
 */

/** The outline of the search page: the top bar and a screen. */
export function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-hidden="true">
      <div className="border-b border-border bg-surface px-4">
        <div className="mx-auto flex h-12 w-full max-w-[1440px] items-center gap-4">
          <Skeleton className="h-5 w-24" />
        </div>
      </div>
      <ScreenSkeleton />
    </div>
  );
}

/** The outline of a screen that sits in its own centred column (Search). */
export function ScreenSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6">
      <ContentSkeleton />
    </div>
  );
}

/** The outline of a screen's content, for places that already provide the column (admin pages). */
export function ContentSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-80 max-w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
