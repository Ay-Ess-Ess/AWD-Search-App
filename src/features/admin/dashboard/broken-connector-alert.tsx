"use client";

/**
 * The red card at the top of the dashboard when an airline that is switched
 * on has a connector that cannot read prices. Nothing is shown otherwise.
 */
import { ButtonLink } from "@/components/ui/button";
import { connectorHealth } from "@/core/airlines";
import { useAirlines } from "@/data/hooks";
import { fill, plural, useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

export function BrokenConnectorAlert({ now }: { now: Date }) {
  const t = useT();
  const airlines = useAirlines();
  const broken = (airlines.data ?? []).filter(
    (airline) => airline.enabled && connectorHealth(airline, now) === "error",
  );
  if (broken.length === 0) return null;

  const texts = t.adminDashboard.alert;
  const title = fill(plural(broken.length, { one: texts.one, other: texts.other }), {
    airlines: broken.map((airline) => airline.name).join(", "),
  });

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2 rounded-field border border-danger bg-surface px-3.5 py-3"
    >
      <div className="min-w-0">
        <div className="font-extrabold text-danger">{title}</div>
        <div className="text-sm text-fg-muted">{texts.body}</div>
      </div>
      <ButtonLink href={ROUTES.manageAirlines} size="sm">
        {texts.action}
      </ButtonLink>
    </div>
  );
}
