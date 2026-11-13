import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchScreen } from "@/features/search/search-screen";
import { ScreenSkeleton } from "@/features/shell/app-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.nav.search };

export default function SearchPage() {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <SessionGate skeleton={<ScreenSkeleton />}>
        <SearchScreen />
      </SessionGate>
    </Suspense>
  );
}
