import type { Metadata } from "next";
import { Suspense } from "react";
import { PricingScreen } from "@/features/admin/pricing/pricing-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { SessionGate } from "@/features/shell/session-gate";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.pricing };

export default function ManagePricingPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SessionGate skeleton={<ContentSkeleton />} permission="admin.view">
        <PricingScreen />
      </SessionGate>
    </Suspense>
  );
}
