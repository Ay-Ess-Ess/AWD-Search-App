/**
 * The airlines the team can search, and the admin switch that turns one on
 * or off.
 */
import type { AirlinesPort } from "../ports";
import { recordAudit } from "./audit-log";
import { onOff } from "@/core/audit-wording";
import { requireAirline } from "./lookups";
import type { MockStore } from "./store";

export function createAirlinesPort(store: MockStore): AirlinesPort {
  return {
    list: () => store.read("workspace.use", (call) => call.state.airlines),

    setEnabled: (airlineId, enabled) =>
      store.change("airlines.manage", (call) => {
        const airline = requireAirline(call.state, airlineId);
        // Flipping the switch to where it already is changes nothing, so it is not logged.
        if (airline.enabled === enabled) return airline;

        airline.enabled = enabled;
        recordAudit(
          call,
          enabled ? "airline.enabled" : "airline.disabled",
          airline.name,
          onOff(!enabled),
          onOff(enabled),
        );
        return airline;
      }),
  };
}
