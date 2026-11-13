"use client";

/**
 * The row of four numbers at the top of the admin dashboard: searches today,
 * searches this week, airlines that are on and active team members.
 */
import type { ReactNode } from "react";

import { Card, CardBody } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Stat } from "@/components/ui/stat";
import { formatCount } from "@/core/format";
import { useAirlines, useDashboardStats, useTeam } from "@/data/hooks";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";

import { countActiveMembers, countAirlinesOn } from "./dashboard-data";

/** The number once it has arrived, and a grey block of the same height until then. */
function statValue(count: number | undefined): ReactNode {
  if (count === undefined) return <Skeleton className="h-8 w-14" />;
  return formatCount(count);
}

export function DashboardStats() {
  const t = useT();
  const stats = useDashboardStats();
  const airlines = useAirlines();
  const team = useTeam();

  // The four numbers come from three requests. When any of them fails, one
  // message replaces the row: a row with holes in it would be harder to read.
  const firstError = stats.error ?? airlines.error ?? team.error;

  function retryFailedRequests() {
    if (stats.isError) stats.refetch();
    if (airlines.isError) airlines.refetch();
    if (team.isError) team.refetch();
  }

  if (firstError !== null) {
    return <LoadError error={firstError} onRetry={retryFailedRequests} />;
  }

  const labels = t.adminDashboard.stats;
  const airlinesOn = airlines.data !== undefined ? countAirlinesOn(airlines.data) : undefined;
  const activeMembers = team.data !== undefined ? countActiveMembers(team.data) : undefined;

  return (
    <Card>
      <CardBody className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
        <Stat label={labels.searchesToday} value={statValue(stats.data?.searchesToday)} />
        <Stat label={labels.searchesThisWeek} value={statValue(stats.data?.searchesThisWeek)} />
        <Stat label={labels.airlinesOn} value={statValue(airlinesOn)} />
        <Stat label={labels.teamMembers} value={statValue(activeMembers)} />
      </CardBody>
    </Card>
  );
}
