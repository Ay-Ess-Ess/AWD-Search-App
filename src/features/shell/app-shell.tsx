"use client";

import type { ReactNode } from "react";
import { SiteFooter } from "@/features/shell/site-footer";
import { SkipLink } from "@/features/shell/skip-link";
import { TopBar } from "@/features/shell/top-bar";

/**
 * The frame around the team's search page: top bar, page content and
 * footer. The admin panel has a frame of its own (`ManageShell`).
 *
 * The frame is rendered on the server too. The page inside waits for the
 * browser session itself (see `SessionGate`).
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <TopBar />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
