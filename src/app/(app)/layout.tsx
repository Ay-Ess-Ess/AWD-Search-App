import { Suspense } from "react";
import { AppShellSkeleton } from "@/features/shell/app-shell-skeleton";
import { AppShell } from "@/features/shell/app-shell";

/**
 * The team's search page (at "/") lives in this `(app)` group. The admin
 * panel has its own group, `(manage)`, with its own frame. The server sends
 * the skeleton; the shell itself only runs in the browser.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
