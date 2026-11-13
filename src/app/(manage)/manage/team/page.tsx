import type { Metadata } from "next";
import { Suspense } from "react";
import { TeamScreen } from "@/features/admin/team/team-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.team };

export default function ManageTeamPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SessionGate skeleton={<ContentSkeleton />} permission="admin.view">
        <TeamScreen />
      </SessionGate>
    </Suspense>
  );
}
