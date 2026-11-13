"use client";

/**
 * The four number tiles at the top of the admin dashboard: searches today,
 * airlines that are on, pricing rules and team members, each with a line of
 * context under it.
 */
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { Stat } from "@/components/ui/stat";
import { connectorHealth } from "@/core/airlines";
import { formatCount } from "@/core/format";
import { currentRules } from "@/core/pricing";
import { useAirlines, useDashboardStats, usePriceRules, useTeam } from "@/data/hooks";
import { LoadError } from "@/features/shell/load-error";
import { fill, plural, useT } from "@/i18n";

import { countActiveMembers, countAirlinesOn } from "./dashboard-data";

/** The value once it has arrived, and a grey block of the same height until then. */
function valueOr(value: ReactNode | undefined): ReactNode {
  return value === undefined ? <Skeleton className="my-1 h-7 w-16" /> : value;
}

export function DashboardStats({ now }: { now: Date }) {
  const t = useT();
  const stats = useDashboardStats();
  const airlines = useAirlines();
  const rules = usePriceRules();
  const team = useTeam();
  const labels = t.adminDashboard.stats;

  // When any request fails, one message replaces the row: a row with holes
  // in it would be harder to read.
  const firstError = stats.error ?? airlines.error ?? rules.error ?? team.error;
  if (firstError !== null) {
    return (
      <LoadError
        error={firstError}
        onRetry={() => {
          for (const query of [stats, airlines, rules, team]) if (query.isError) query.refetch();
        }}
      />
    );
  }

  const broken = (airlines.data ?? []).filter(
    (airline) => airline.enabled && connectorHealth(airline, now) === "error",
  ).length;
  const activeRules = rules.data === undefined ? undefined : currentRules(rules.data, now);
  const overrides = activeRules?.filter((rule) => rule.match.type !== "default").length ?? 0;
  const invited = (team.data ?? []).filter((user) => user.status === "invited").length;

  return (
    <div className="grid grid-cols-2 gap-2.5 min-[860px]:grid-cols-4">
      <Stat
        label={labels.searchesToday}
        value={valueOr(stats.data && formatCount(stats.data.searchesToday))}
        hint={stats.data && plural(stats.data.searchesThisWeek, labels.searchesTodaySub)}
      />
      <Stat
        label={labels.airlinesOn}
        value={valueOr(
          airlines.data &&
            fill(labels.airlinesOnValue, {
              on: countAirlinesOn(airlines.data),
              total: airlines.data.length,
            }),
        )}
        hint={
          airlines.data && (broken > 0 ? plural(broken, labels.needAttention) : labels.allHealthy)
        }
      />
      <Stat
        label={labels.pricingRules}
        value={valueOr(activeRules && formatCount(activeRules.length))}
        hint={activeRules && plural(overrides, labels.overrides)}
      />
      <Stat
        label={labels.teamMembers}
        value={valueOr(team.data && formatCount(countActiveMembers(team.data)))}
        hint={team.data && (invited > 0 ? plural(invited, labels.invited) : labels.noneInvited)}
      />
    </div>
  );
}
