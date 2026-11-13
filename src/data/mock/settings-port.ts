/**
 * Workspace settings. They fall into two groups with different permissions:
 * results settings (saving and retention) and content settings (the texts and
 * the extension fields).
 */
import { AppError } from "@/core/errors";
import type { Permission } from "@/core/permissions";
import type { Settings } from "@/core/types";
import { settingsPatchSchema } from "@/core/validation";
import type { SettingsPort } from "../ports";
import { requirePermission } from "./access";
import { recordAudit } from "./audit-log";
import { SETTING_NAMES, settingValue } from "./audit-wording";
import type { Call, MockStore } from "./store";

/** Which permission each setting needs. The order is also the order of the audit entries. */
const SETTING_PERMISSIONS: ReadonlyArray<{ field: keyof Settings; permission: Permission }> = [
  { field: "saveOptions", permission: "results.manage" },
  { field: "retentionDays", permission: "results.manage" },
  { field: "bannerText", permission: "content.manage" },
  { field: "disclaimerText", permission: "content.manage" },
  { field: "minExtensionVersion", permission: "content.manage" },
  { field: "extensionDownloadUrl", permission: "content.manage" },
  { field: "overlayMessage", permission: "content.manage" },
];

/** Stores one setting and logs the change. Does nothing when the value stays the same. */
function changeSetting<Field extends keyof Settings>(
  call: Call,
  field: Field,
  value: Settings[Field],
): void {
  const settings = call.state.settings;
  const previous = settings[field];
  if (previous === value) return;

  settings[field] = value;
  recordAudit(
    call,
    "settings.updated",
    SETTING_NAMES[field],
    settingValue(previous),
    settingValue(value),
  );
}

export function createSettingsPort(store: MockStore): SettingsPort {
  return {
    get: () => store.read("workspace.use", (call) => call.state.settings),

    update: (changes) =>
      // Everyone signed in gets this far; the permission that is really
      // needed depends on which fields the request contains.
      store.change("workspace.use", (call) => {
        const requested = SETTING_PERMISSIONS.filter(({ field }) => changes[field] !== undefined);

        // Check everything first, so a refused request changes nothing at all.
        for (const { permission } of requested) requirePermission(call.user, permission);
        // The same rules the forms use: a server never trusts what a form sent.
        if (!settingsPatchSchema.safeParse(changes).success) throw new AppError("invalid_input");

        for (const { field } of requested) {
          const value = changes[field];
          if (value !== undefined) changeSetting(call, field, value);
        }
        return call.state.settings;
      }),
  };
}
