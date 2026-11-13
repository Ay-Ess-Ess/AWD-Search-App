"use client";

/**
 * The admin dashboard: today's numbers, the health of every airline
 * connector, the extension in this browser and the latest admin changes.
 */
import { PageHeader } from "@/components/ui/page-header";
import { useCan } from "@/features/auth/auth-provider";
import { useT } from "@/i18n";
import { useNow } from "@/lib/use-now";

import { ConnectorHealthCard } from "./connector-health-card";
import { DashboardStats } from "./dashboard-stats";
import { ExtensionCard } from "./extension-card";
import { LatestChangesCard } from "./latest-changes-card";

export function DashboardScreen() {
  const t = useT();
  const now = useNow();
  // The audit log has its own permission. Without it the data source would
  // refuse the request, so the card is not shown at all.
  const canViewAudit = useCan("audit.view");

  return (
    <>
      <PageHeader title={t.adminDashboard.title} description={t.adminDashboard.description} />

      <DashboardStats />

      {/* Two columns on a wide screen, one column below that. min-w-0 lets a column shrink instead of pushing the page wider. */}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <ConnectorHealthCard now={now} />
          <ExtensionCard />
        </div>
        {canViewAudit ? (
          <div className="min-w-0">
            <LatestChangesCard now={now} />
          </div>
        ) : null}
      </div>
    </>
  );
}
