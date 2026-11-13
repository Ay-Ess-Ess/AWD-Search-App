import "server-only";

/** The airlines the team can search, and the admin switch that turns one on or off. */
import { z } from "zod";
import { onOff } from "@/core/audit-wording";
import type { AirlinesPort } from "@/data/ports";
import { recordAudit } from "../audit";
import { db } from "../db";
import { requireAirline } from "../lookups";
import { toAirline, type AirlineRow } from "../rows";
import { idSchema, noArgs, type RpcArea } from "./define";

export const airlinesApi: RpcArea<AirlinesPort> = {
  list: {
    permission: "workspace.use",
    args: noArgs,
    run: async () => {
      const rows = await db()<AirlineRow[]>`select * from public.airlines order by position, name`;
      return rows.map(toAirline);
    },
  },

  setEnabled: {
    permission: "airlines.manage",
    args: z.tuple([idSchema, z.boolean()]),
    run: (call, airlineId, enabled) =>
      db().begin(async (sql) => {
        const airline = await requireAirline(sql, airlineId, true);
        // Flipping the switch to where it already is changes nothing, so it is not logged.
        if (airline.enabled === enabled) return airline;

        const [row] = await sql<AirlineRow[]>`
          update public.airlines set enabled = ${enabled} where id = ${airlineId} returning *
        `;
        await recordAudit(
          sql,
          call,
          enabled ? "airline.enabled" : "airline.disabled",
          airline.name,
          onOff(!enabled),
          onOff(enabled),
        );
        return toAirline(row);
      }),
  },
};
