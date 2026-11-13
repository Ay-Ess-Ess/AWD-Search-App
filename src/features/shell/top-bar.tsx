"use client";

import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountMenu } from "@/features/shell/account-menu";
import { Brand } from "@/features/shell/brand";
import { DemoControls } from "@/features/shell/demo-controls";
import { SignedInOnly } from "@/features/shell/signed-in-only";
import { ThemeToggle } from "@/features/shell/theme-toggle";
import { IS_DEMO } from "@/lib/env";
import { HOME_ROUTE } from "@/lib/routes";

/**
 * The bar at the top of the search page: the product name on the left and
 * round buttons on the right. The admin panel is not linked here; it lives at
 * its own address (/manage).
 */
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg">
      <div className="mx-auto flex h-14 w-full max-w-[1120px] items-center gap-2.5 px-[clamp(14px,3vw,28px)]">
        <Brand href={HOME_ROUTE} />
        <HeaderControls />
      </div>
    </header>
  );
}

/** The account menu (or the demo menu) and the theme switch, once the session is known. Shared by both top bars. */
export function HeaderControls() {
  return (
    <Suspense fallback={<Skeleton className="h-9 w-40 rounded-full" />}>
      <SignedInOnly>
        {IS_DEMO ? <DemoControls /> : <AccountMenu />}
        <ThemeToggle />
      </SignedInOnly>
    </Suspense>
  );
}
