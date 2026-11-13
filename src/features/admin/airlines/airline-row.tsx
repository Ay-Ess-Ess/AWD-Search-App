"use client";

/**
 * One airline on the Airlines page, as in the design: its name, the health
 * of its connector, the connector version, and "On"/"Off" with the large
 * switch that turns the airline on or off for the whole team.
 */
import { useId } from "react";
import { Switch } from "@/components/ui/switch";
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
    <li className="-mt-px flex flex-wrap items-center gap-x-[18px] gap-y-2.5 border-t border-border px-4 py-3.5 min-[860px]:grid min-[860px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_96px_200px]">
      <div className="min-w-0 flex-[1.2_1_170px]">
        <div className="text-base font-extrabold">{airline.name}</div>
        <div className="text-sm text-fg-muted">
          {fill(t.adminAirlines.minVersion, { version: airline.connectorMinVersion })}
        </div>
      </div>

      <div className="min-w-0 flex-[1.5_1_210px]">
        <ConnectorHealthLight airline={airline} now={now} t={t} />
      </div>

      <div className="flex-[0_0_96px]">
        <div className="label-caps">{t.adminAirlines.connector}</div>
        <div className="font-mono text-[0.875rem] font-medium">
          {site !== null ? `v${site.version}` : t.airlines.noConnector}
        </div>
      </div>

      <div className="ml-auto">
        <div className="flex items-center justify-end gap-2">
          {/* The word repeats what the switch already tells a screen reader, so it is for the eye only. */}
          <span aria-hidden="true" className="min-w-6 text-right text-sm font-extrabold">
            {airline.enabled ? t.adminAirlines.on : t.adminAirlines.off}
          </span>
          <Switch
            size="lg"
            checked={airline.enabled}
            onCheckedChange={(enabled) => onSwitch(airline, enabled)}
            label={fill(t.adminAirlines.switchLabel, { airline: airline.name })}
            describedBy={site === null ? hintId : undefined}
            disabled={switchesLocked || cannotSwitchOn}
          />
        </div>
        {site === null ? (
          <p id={hintId} className="mt-1.5 max-w-64 text-right text-xs text-fg-muted">
            {t.adminAirlines.noConnectorHint}
          </p>
        ) : null}
      </div>
    </li>
  );
}
