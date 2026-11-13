/**
 * Which permission each workspace setting needs. Settings fall into two
 * groups: results settings (saving and retention) and content settings (the
 * texts and the extension fields). The order is also the order of the audit
 * entries when several settings change at once.
 */
import type { Permission } from "./permissions";
import type { Settings } from "./types";

export const SETTING_PERMISSIONS: ReadonlyArray<{ field: keyof Settings; permission: Permission }> =
  [
    { field: "saveOptions", permission: "results.manage" },
    { field: "retentionDays", permission: "results.manage" },
    { field: "bannerText", permission: "content.manage" },
    { field: "disclaimerText", permission: "content.manage" },
    { field: "minExtensionVersion", permission: "content.manage" },
    { field: "extensionDownloadUrl", permission: "content.manage" },
    { field: "overlayMessage", permission: "content.manage" },
  ];
