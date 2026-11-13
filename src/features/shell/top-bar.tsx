"use client";

import { AccountMenu } from "@/features/shell/account-menu";
import { Brand } from "@/features/shell/brand";
import { DemoControls } from "@/features/shell/demo-controls";
import { IS_DEMO } from "@/lib/env";
import { HOME_ROUTE } from "@/lib/routes";

/**
 * The bar at the top of the search page: product name and account. The
 * admin panel is not linked here; it lives at its own address (/manage).
 */
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface">
      <div className="mx-auto flex h-12 w-full max-w-[1440px] items-center gap-4 px-4">
        <Brand href={HOME_ROUTE} />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {IS_DEMO ? <DemoControls /> : null}
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
