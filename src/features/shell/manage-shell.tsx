"use client";

import { Suspense, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminNav } from "@/features/shell/admin-nav";
import { Brand } from "@/features/shell/brand";
import { SignedInOnly } from "@/features/shell/signed-in-only";
import { SkipLink } from "@/features/shell/skip-link";
import { HeaderControls } from "@/features/shell/top-bar";
import { useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

/**
 * The frame around the admin panel at /manage: its own top bar, the section
 * list on the left and the page on the right. It is separate from the search
 * page on purpose: the panel is opened by its address, not from a tab.
 *
 * The frame is rendered on the server too. Each page waits for the browser
 * session and checks the admin permission itself (see `SessionGate`).
 */
export function ManageShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <ManageTopBar />
      <main id="main" className="flex-1">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col items-start gap-[clamp(12px,2.4vw,24px)] px-[clamp(14px,3vw,28px)] pt-[clamp(14px,2.4vw,24px)] pb-14 min-[860px]:flex-row">
          {/* Members never see the sections: every admin page would refuse them. */}
          <Suspense fallback={<AdminNavSkeleton />}>
            <SignedInOnly permission="admin.view">
              <AdminNav />
            </SignedInOnly>
          </Suspense>
          <div className="grid w-full min-w-0 flex-1 gap-3.5">{children}</div>
        </div>
      </main>
    </div>
  );
}

function ManageTopBar() {
  const t = useT();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg">
      <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-2.5 px-[clamp(14px,3vw,28px)]">
        <Brand href={ROUTES.manage} tag={t.common.manage.suffix} />
        {/* Not on phones: the bar has no room. `!` beats the button's own `inline-flex`. */}
        <ButtonLink href={ROUTES.search} size="sm" variant="pill" className="max-sm:hidden!">
          <span aria-hidden="true">←</span>
          {t.common.manage.toSearch}
        </ButtonLink>
        <HeaderControls />
      </div>
    </header>
  );
}

/** Grey blocks where the section list appears once the session is known. */
function AdminNavSkeleton() {
  return (
    <div className="w-full space-y-0.5 min-[860px]:w-52 min-[860px]:shrink-0" aria-hidden="true">
      <Skeleton className="h-11 w-full rounded-md" />
      <Skeleton className="h-11 w-full rounded-md" />
      <Skeleton className="h-11 w-full rounded-md" />
      <Skeleton className="h-11 w-full rounded-md" />
    </div>
  );
}
