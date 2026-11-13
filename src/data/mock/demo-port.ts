/**
 * Controls that only the demo has: start a session without a sign-in page,
 * start over, pretend the browser extension is in some state, and pretend it
 * read an airline's results page.
 */
import type { ExtensionStatus } from "@/core/types";
import type { DemoPort } from "../ports";
import { signedInUser } from "./access";
import { simulateCapturedOptions } from "./capture";
import { requireAirline, requireSearch } from "./lookups";
import { buildSeed } from "./seed";
import type { MockStore } from "./store";

/** The version the pretend extension reports whenever it is installed. */
const DEMO_EXTENSION_VERSION = "1.0.0";

export function createDemoPort(store: MockStore): DemoPort {
  return {
    startSession: () =>
      store.changePublic((call) => {
        const current = signedInUser(call.state);
        if (current !== null) return { user: current };

        const owner = call.state.users.find(
          (user) => user.role === "owner" && user.status === "active",
        );
        if (owner === undefined) return null;
        call.state.session = { userId: owner.id };
        return { user: owner };
      }),

    reset: () =>
      store.change("workspace.use", (call) => {
        const fresh = buildSeed(call.now, call.newId);

        // Stay signed in when the same account exists in the fresh data.
        // Ids are new after a reset, so the account is found by its email.
        const sameAccount = fresh.users.find(
          (user) => user.email === call.user.email && user.status === "active",
        );
        fresh.session = sameAccount === undefined ? null : { userId: sameAccount.id };

        store.clearStorage();
        // `call.state` is the object the store saves when this change ends,
        // so the fresh data is copied into it instead of replacing it.
        Object.assign(call.state, fresh);
      }),

    setExtensionState: (state) =>
      store.change("workspace.use", (call) => {
        const status: ExtensionStatus = {
          state,
          version: state === "not_installed" ? null : DEMO_EXTENSION_VERSION,
        };
        call.state.extension = status;
      }),

    simulateCapture: (searchId) =>
      store.change("workspace.use", (call) => {
        const search = requireSearch(call.state, searchId);
        const airline = requireAirline(call.state, search.airlineId);

        // A switched-off airline has no overlay, so nothing is read at all.
        if (!airline.enabled) return { saved: 0 };

        const found = simulateCapturedOptions(search, airline.code);
        if (found.length === 0) return { saved: 0 };

        // The connector read the page, whether or not the options are kept.
        airline.lastOkAt = call.now.toISOString();
        if (!call.state.settings.saveOptions) return { saved: 0 };

        // Reading the same page again refreshes its options instead of piling up copies.
        const otherOptions = call.state.options.filter((option) => option.searchId !== search.id);
        const saved = found.map((option) => ({
          ...option,
          id: call.newId(),
          searchId: search.id,
          airlineId: airline.id,
          seenAt: call.now.toISOString(),
          seenBy: call.user.id,
        }));
        call.state.options = [...otherOptions, ...saved];
        return { saved: saved.length };
      }),
  };
}
