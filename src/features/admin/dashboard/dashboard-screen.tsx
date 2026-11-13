"use client";

/**
 * The admin dashboard, as in the design: today's date, a red alert when
 * United banned a search account or a connector cannot read prices, four numbers, the health of every airline
 * connector and the latest admin changes.
 */
import { PageHeader } from "@/components/ui/page-header";
import { formatLongDay } from "@/core/format";
import { useCan } from "@/features/auth/auth-provider";
import { useT } from "@/i18n";
import { useNow } from "@/lib/use-now";

import { AccountsAlert } from "./accounts-alert";
import { BrokenConnectorAlert } from "./broken-connector-alert";
import { ConnectorHealthCard } from "./connector-health-card";
import { DashboardStats } from "./dashboard-stats";
import { LatestChangesCard } from "./latest-changes-card";

export function DashboardScreen() {
  const t = useT();
  const now = useNow();
  // The audit log has its own permission. Without it the data source would
  // refuse the request, so the card is not shown at all.
  const canViewAudit = useCan("audit.view");

  return (
    <>
      <PageHeader title={t.adminDashboard.title} description={formatLongDay(now)} />
      <AccountsAlert />
      <BrokenConnectorAlert now={now} />
      <DashboardStats now={now} />

      <div className="flex flex-wrap items-start gap-3.5">
        <ConnectorHealthCard now={now} />
        {canViewAudit ? <LatestChangesCard /> : null}
      </div>
    </>
  );
}
