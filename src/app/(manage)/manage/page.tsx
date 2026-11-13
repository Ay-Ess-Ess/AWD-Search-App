import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardScreen } from "@/features/admin/dashboard/dashboard-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.dashboard };

export default function ManageDashboardPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SessionGate skeleton={<ContentSkeleton />} permission="admin.view">
        <DashboardScreen />
      </SessionGate>
    </Suspense>
  );
}
