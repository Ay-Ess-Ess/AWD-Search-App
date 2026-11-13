import type { Metadata } from "next";
import { Suspense } from "react";
import { AuditScreen } from "@/features/admin/audit/audit-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.audit };

export default function ManageAuditPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SessionGate skeleton={<ContentSkeleton />} permission="admin.view">
        <AuditScreen />
      </SessionGate>
    </Suspense>
  );
}
