import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchHistoryScreen } from "@/features/admin/search-history/search-history-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.searches };

export default function ManageSearchesPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SessionGate skeleton={<ContentSkeleton />} permission="admin.view">
        <SearchHistoryScreen />
      </SessionGate>
    </Suspense>
  );
}
