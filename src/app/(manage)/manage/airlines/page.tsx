import type { Metadata } from "next";
import { Suspense } from "react";
import { AirlinesScreen } from "@/features/admin/airlines/airlines-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.airlines };

export default function ManageAirlinesPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SessionGate skeleton={<ContentSkeleton />} permission="admin.view">
        <AirlinesScreen />
      </SessionGate>
    </Suspense>
  );
}
