"use client";

import { ArrowLeft, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useCan } from "@/features/auth/auth-provider";
import { AccountMenu } from "@/features/shell/account-menu";
import { AdminNav } from "@/features/shell/admin-nav";
import { Brand } from "@/features/shell/brand";
import { DemoControls } from "@/features/shell/demo-controls";
import { ManageShellSkeleton } from "@/features/shell/manage-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { SkipLink } from "@/features/shell/skip-link";
import { useT } from "@/i18n";
import { IS_DEMO } from "@/lib/env";
import { ROUTES } from "@/lib/routes";

/**
 * The frame around the admin panel at /manage: its own top bar, the section
 * list on the left and the page on the right. It is separate from the search
 * page on purpose: the panel is opened by its address, not from a tab.
 */
export function ManageShell({ children }: { children: ReactNode }) {
  return (
    <SessionGate skeleton={<ManageShellSkeleton />}>
      <div className="flex min-h-dvh flex-col">
        <SkipLink />
        <ManageTopBar />
        <main id="main" className="flex-1">
          <ManageContent>{children}</ManageContent>
        </main>
      </div>
    </SessionGate>
  );
}

function ManageTopBar() {
  const t = useT();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface">
      <div className="mx-auto flex h-12 w-full max-w-[1440px] items-center gap-4 px-4">
        <Brand href={ROUTES.manage} suffix={t.common.manage.suffix} />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <ButtonLink
            href={ROUTES.search}
            size="sm"
            variant="ghost"
            className="hidden sm:inline-flex"
            iconLeft={<ArrowLeft className="size-4" aria-hidden="true" />}
          >
            {t.common.manage.toSearch}
          </ButtonLink>
          {IS_DEMO ? <DemoControls /> : null}
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

/**
 * Members who open /manage see an explanation instead of the panel (the
 * data source would refuse their requests anyway).
 */
function ManageContent({ children }: { children: ReactNode }) {
  const t = useT();
  const allowed = useCan("admin.view");

  if (!allowed) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-16">
        <EmptyState
          icon={<ShieldAlert className="size-6" aria-hidden="true" />}
          title={t.common.adminAccess.title}
          headingLevel={1}
          description={t.common.adminAccess.body}
          action={<ButtonLink href={ROUTES.search}>{t.common.adminAccess.action}</ButtonLink>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-6 lg:flex-row">
      <AdminNav />
      <div className="min-w-0 flex-1 space-y-6">
        <p className="text-sm text-fg-muted lg:hidden">{t.common.adminNav.wideScreenHint}</p>
        {children}
      </div>
    </div>
  );
}
