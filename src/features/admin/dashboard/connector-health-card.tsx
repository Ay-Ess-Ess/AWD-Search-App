"use client";

/**
 * The "Connector health" card of the admin dashboard: every airline with its
 * on/off state and how its connector is doing. Airlines that are on come
 * first, because those are the ones the team is using right now.
 */
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { useAirlines } from "@/data/hooks";
import { ConnectorHealthLight } from "@/features/shared/connector-health";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

import { CardListSkeleton } from "./card-list-skeleton";
import { airlinesOnFirst } from "./dashboard-data";

/** The demo team has three airlines, so three placeholder rows keep the card from jumping. */
const SKELETON_ROWS = 3;

export function ConnectorHealthCard({ now }: { now: Date }) {
  const t = useT();
  const airlines = useAirlines();
  const texts = t.adminDashboard.health;

  function renderAirlines() {
    if (airlines.isPending) return <CardListSkeleton rows={SKELETON_ROWS} />;

    if (airlines.isError) {
      return (
        <CardBody>
          <LoadError error={airlines.error} onRetry={() => airlines.refetch()} />
        </CardBody>
      );
    }

    if (airlines.data.length === 0) {
      return <CardBody className="text-base text-fg-muted">{texts.empty}</CardBody>;
    }

    return (
      <ul className="divide-y divide-border">
        {airlinesOnFirst(airlines.data).map((airline) => (
          <li
            key={airline.id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 px-4 py-3"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-base font-medium text-fg">{airline.name}</span>
              {/* The badge says "On" or "Off" in words; its colour is only an extra hint. */}
              <Badge tone={airline.enabled ? "success" : "neutral"}>
                {airline.enabled ? texts.on : texts.off}
              </Badge>
            </div>
            {/* A fixed width lines the health lights up under each other on a wide screen. */}
            <div className="w-full sm:w-64">
              <ConnectorHealthLight airline={airline} now={now} t={t} />
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Card>
      <CardHeader
        title={texts.heading}
        description={texts.description}
        actions={
          <ButtonLink href={ROUTES.manageAirlines} size="sm">
            {texts.manage}
          </ButtonLink>
        }
      />
      {renderAirlines()}
    </Card>
  );
}
