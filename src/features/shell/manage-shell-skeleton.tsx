import { Skeleton } from "@/components/ui/skeleton";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";

/** The outline of the admin panel while it loads: top bar, section list and a screen. */
export function ManageShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-hidden="true">
      <div className="border-b border-border px-[clamp(14px,3vw,28px)]">
        <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-4">
          <Skeleton className="h-6 w-40" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-[clamp(14px,3vw,28px)] py-6 min-[860px]:flex-row">
        <div className="space-y-0.5 min-[860px]:w-52 min-[860px]:shrink-0">
          <Skeleton className="h-11 w-full rounded-md" />
          <Skeleton className="h-11 w-full rounded-md" />
          <Skeleton className="h-11 w-full rounded-md" />
          <Skeleton className="h-11 w-full rounded-md" />
        </div>
        <div className="min-w-0 flex-1">
          <ContentSkeleton />
        </div>
      </div>
    </div>
  );
}
