"use client";

/**
 * One airline in the table on the Airlines page: its name, its connector,
 * the connector's health and the switch that turns the airline on or off.
 */
import { useId } from "react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Td, Tr } from "@/components/ui/table";
import { getAirlineSite } from "@/core/airlines";
import type { Airline } from "@/core/types";
import { ConnectorHealthLight } from "@/features/shared/connector-health";
import { fill, useT } from "@/i18n";

export function AirlineRow({
  airline,
  now,
  switchesLocked,
  onSwitch,
}: {
  airline: Airline;
  now: Date;
  /** True while the person may not use the switches (no permission, or a change is being saved). */
  switchesLocked: boolean;
  /** Called with the state the person asked for. It must ask for confirmation first. */
  onSwitch: (airline: Airline, enabled: boolean) => void;
}) {
  const t = useT();
  const hintId = useId();
  const site = getAirlineSite(airline.code);

  // Without a connector the extension cannot read the airline's pages, so the
  // airline may not be switched on. Switching it OFF stays possible, in case
  // an airline was left on after its connector was taken out.
  const cannotSwitchOn = site === null && !airline.enabled;

  return (
    <Tr>
      <Td>
        <div className="text-lg font-medium text-fg">{airline.name}</div>
        <div className="font-mono text-xs text-fg-muted">{airline.code}</div>
      </Td>

      <Td>
        {site !== null ? (
          <>
            <div className="whitespace-nowrap">
              {fill(t.airlines.connectorVersion, { version: site.version })}
            </div>
            <div className="text-xs whitespace-nowrap text-fg-muted">
              {fill(t.adminAirlines.minVersion, { version: airline.connectorMinVersion })}
            </div>
          </>
        ) : (
          <Badge tone="neutral">{t.airlines.noConnector}</Badge>
        )}
      </Td>

      <Td>
        <ConnectorHealthLight airline={airline} now={now} t={t} />
      </Td>

      <Td>
        <div className="flex items-center gap-3">
          <Switch
            size="lg"
            checked={airline.enabled}
            onCheckedChange={(enabled) => onSwitch(airline, enabled)}
            label={fill(t.adminAirlines.switchLabel, { airline: airline.name })}
            describedBy={site === null ? hintId : undefined}
            disabled={switchesLocked || cannotSwitchOn}
          />
          {/* The word repeats what the switch already tells a screen reader, so it is for the eye only. */}
          <span aria-hidden="true" className="text-base font-medium text-fg">
            {airline.enabled ? t.adminAirlines.on : t.adminAirlines.off}
          </span>
        </div>
        {site === null ? (
          <p id={hintId} className="mt-1.5 max-w-64 text-xs text-fg-muted">
            {t.adminAirlines.noConnectorHint}
          </p>
        ) : null}
      </Td>
    </Tr>
  );
}
