import "server-only";

/**
 * Workspace settings. Which permission is needed depends on which settings
 * a request changes (see `SETTING_PERMISSIONS`).
 */
import { z } from "zod";
import { SETTING_NAMES, settingValue } from "@/core/audit-wording";
import { AppError } from "@/core/errors";
import { SETTING_PERMISSIONS } from "@/core/setting-permissions";
import type { Settings } from "@/core/types";
import { settingsPatchSchema } from "@/core/validation";
import type { SettingsPort } from "@/data/ports";
import { recordAudit } from "../audit";
import { db, type Db } from "../db";
import { toSettings, type SettingsRow } from "../rows";
import { requirePermission } from "../session";
import { noArgs, type RpcArea } from "./define";

async function readSettings(sql: Db, forUpdate = false): Promise<Settings> {
  const [row] = forUpdate
    ? await sql<SettingsRow[]>`select * from public.settings for update`
    : await sql<SettingsRow[]>`select * from public.settings`;
  // The migration adds the one row; without it the database is not set up.
  if (row === undefined) throw new AppError("unknown", "The settings row is missing.");
  return toSettings(row);
}

export const settingsApi: RpcArea<SettingsPort> = {
  get: {
    permission: "workspace.use",
    args: noArgs,
    run: () => readSettings(db()),
  },

  update: {
    // Everyone signed in gets this far; the permission that is really needed
    // depends on which fields the request contains.
    permission: "workspace.use",
    args: z.tuple([settingsPatchSchema]),
    run: (call, changes) =>
      db().begin(async (sql) => {
        const requested = SETTING_PERMISSIONS.filter(({ field }) => changes[field] !== undefined);
        // Check everything first, so a refused request changes nothing at all.
        for (const { permission } of requested) requirePermission(call.user, permission);

        const current = await readSettings(sql, true);
        const next: Settings = { ...current };
        let changed = false;
        for (const { field } of requested) {
          const value = changes[field];
          if (value === undefined || value === current[field]) continue;
          Object.assign(next, { [field]: value });
          changed = true;
          await recordAudit(
            sql,
            call,
            "settings.updated",
            SETTING_NAMES[field],
            settingValue(current[field]),
            settingValue(value),
          );
        }
        if (!changed) return current;

        const [row] = await sql<SettingsRow[]>`
          update public.settings set
            save_options = ${next.saveOptions},
            retention_days = ${next.retentionDays},
            banner_text = ${next.bannerText},
            disclaimer_text = ${next.disclaimerText},
            min_extension_version = ${next.minExtensionVersion},
            extension_download_url = ${next.extensionDownloadUrl},
            overlay_message = ${next.overlayMessage}
          returning *
        `;
        return toSettings(row);
      }),
  },
};
