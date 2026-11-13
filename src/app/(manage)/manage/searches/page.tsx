import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchHistoryScreen } from "@/features/admin/search-history/search-history-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.searches };

export default function ManageSearchesPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SearchHistoryScreen />
    </Suspense>
  );
}
