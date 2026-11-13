"use client";

/**
 * The "Connector health" card of the admin dashboard: every airline with a
 * coloured dot, its state in words and when it last found prices. Airlines
 * that are on come first, because those are the ones the team is using.
 */
import { useAirlines } from "@/data/hooks";
import { HealthDot, healthOf, LastReport } from "@/features/shared/connector-health";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

import { CardListSkeleton } from "./card-list-skeleton";
import { airlinesOnFirst } from "./dashboard-data";

export function ConnectorHealthCard({ now }: { now: Date }) {
  const t = useT();
  const airlines = useAirlines();
  const texts = t.adminDashboard.health;

  function renderAirlines() {
    if (airlines.isPending) return <CardListSkeleton rows={3} />;
    if (airlines.isError) {
      return <LoadError error={airlines.error} onRetry={() => airlines.refetch()} />;
    }
    if (airlines.data.length === 0) {
      return <p className="border-t border-border py-2.5 text-fg-muted">{texts.empty}</p>;
    }

    return (
      <ul>
        {airlinesOnFirst(airlines.data).map((airline) => {
          const state = healthOf(airline, now, t);
          return (
            <li
              key={airline.id}
              className="flex items-center justify-between gap-2.5 border-t border-border py-[9px]"
            >
              <span className="flex min-w-0 items-center gap-[9px] font-bold">
                <HealthDot className={state.dot} />
                {airline.name}
              </span>
              <span className="text-right text-sm">
                <span className={cn("font-bold", state.text)}>{state.words}</span>
                <span className="text-fg-muted">
                  {" · "}
                  <LastReport airline={airline} now={now} t={t} />
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section className="min-w-0 flex-[1_1_340px] rounded-lg border border-border bg-surface p-4">
      <h2 className="section-title mb-1.5">{texts.heading}</h2>
      {renderAirlines()}
    </section>
  );
}
