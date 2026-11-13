import "server-only";

/**
 * Saved award options (written by the browser extension, later). Only miles
 * and taxes are stored; cash prices are calculated when shown.
 */
import { CLEARED_OPTIONS_TARGET } from "@/core/audit-wording";
import type { OptionsPort } from "@/data/ports";
import { recordAudit } from "../audit";
import { db } from "../db";
import { applyRetention } from "../retention";
import { toSavedOption, type OptionRow } from "../rows";
import { noArgs, type RpcArea } from "./define";

export const optionsApi: RpcArea<OptionsPort> = {
  list: {
    permission: "workspace.use",
    args: noArgs,
    run: async (call) => {
      await applyRetention(db(), call.now);
      const rows = await db()<
        OptionRow[]
      >`select * from public.saved_options order by seen_at desc`;
      return rows.map(toSavedOption);
    },
  },

  clearAll: {
    permission: "results.manage",
    args: noArgs,
    run: (call) =>
      db().begin(async (sql) => {
        const deleted = (await sql`delete from public.saved_options returning id`).length;
        await recordAudit(
          sql,
          call,
          "options.cleared",
          CLEARED_OPTIONS_TARGET,
          String(deleted),
          null,
        );
        return { deleted };
      }),
  },
};
