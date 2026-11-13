import { Suspense } from "react";
import { ManageShellSkeleton } from "@/features/shell/manage-shell-skeleton";
import { ManageShell } from "@/features/shell/manage-shell";

/**
 * The admin panel lives at /manage, apart from the team's search page: it
 * has its own frame (section list, no search navigation). The frame is
 * rendered on the server; each page waits for the browser session itself.
 */
export default function ManageLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ManageShellSkeleton />}>
      <ManageShell>{children}</ManageShell>
    </Suspense>
  );
}
