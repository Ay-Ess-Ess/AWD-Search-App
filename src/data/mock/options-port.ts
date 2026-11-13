/**
 * The saved award options behind the results board. Only miles and taxes are
 * stored; the board works out cash prices from the pricing rules.
 */
import type { OptionsPort } from "../ports";
import { recordAudit } from "./audit-log";
import { CLEARED_OPTIONS_TARGET } from "@/core/audit-wording";
import type { MockStore } from "./store";

export function createOptionsPort(store: MockStore): OptionsPort {
  return {
    // Options of switched-off airlines are included: the board hides them itself.
    list: () => store.read("workspace.use", (call) => call.state.options),

    clearAll: () =>
      store.change("results.manage", (call) => {
        const deleted = call.state.options.length;
        call.state.options = [];
        recordAudit(call, "options.cleared", CLEARED_OPTIONS_TARGET, String(deleted), null);
        return { deleted };
      }),
  };
}
