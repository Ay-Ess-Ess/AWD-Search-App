import { Skeleton } from "@/components/ui/skeleton";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";

/** The outline of the admin panel while it loads: top bar, section list and a screen. */
export function ManageShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-hidden="true">
      <div className="border-b border-border bg-surface px-4">
        <div className="mx-auto flex h-12 w-full max-w-[1440px] items-center gap-4">
          <Skeleton className="h-5 w-32" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-6 lg:flex-row">
        <div className="space-y-2 lg:w-52 lg:shrink-0">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <ContentSkeleton />
        </div>
      </div>
    </div>
  );
}
