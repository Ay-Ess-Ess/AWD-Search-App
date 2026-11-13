import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountsScreen } from "@/features/admin/accounts/accounts-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.accounts };

export default function ManageAccountsPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SessionGate skeleton={<ContentSkeleton />} permission="accounts.manage">
        <AccountsScreen />
      </SessionGate>
    </Suspense>
  );
}
