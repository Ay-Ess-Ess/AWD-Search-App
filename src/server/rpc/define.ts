import "server-only";

/**
 * The shape of every API method. The browser's data source (src/data/api)
 * calls POST /api/rpc/<area>/<method> with the method's arguments; the
 * server finds the method here, checks who is asking and what they sent,
 * and runs it.
 *
 * The types tie each method to the same contract the demo data source
 * implements (`DataSource` in src/data/ports.ts): a method that takes other
 * arguments or returns something else does not compile.
 */
import { z } from "zod";
import type { Permission } from "@/core/permissions";
import type { User } from "@/core/types";
import type { DataSource } from "@/data/ports";

/** What every method receives besides its arguments. */
export interface Call {
  /** The signed-in team member. */
  user: User;
  /** The moment of the request, read once, so every timestamp it writes is the same. */
  now: Date;
  /** The person's time zone, e.g. "Europe/London": where "today" starts for them. */
  timeZone: string;
}

type AnyMethod = (...args: never[]) => Promise<unknown>;

export interface RpcMethod<Method extends AnyMethod> {
  /** What the person needs to call it at all (some methods check more inside). */
  permission: Permission;
  /** Checks the arguments the browser sent. Anything else is refused as "invalid_input". */
  args: z.ZodType<Parameters<Method>>;
  run(call: Call, ...args: Parameters<Method>): ReturnType<Method>;
}

/** One area of the API, method by method, as in the data contract. */
export type RpcArea<Port> = {
  [Name in keyof Port]: Port[Name] extends AnyMethod ? RpcMethod<Port[Name]> : never;
};

/**
 * The areas the API answers. Signing in happens in the browser with Supabase
 * Auth (and /api/session), the extension reports from the browser, and live
 * search has its own route (/api/united).
 */
export type ApiAreas = Pick<
  DataSource,
  "airlines" | "rules" | "searches" | "options" | "settings" | "team" | "audit" | "dashboard"
>;

export type RpcTable = { [Area in keyof ApiAreas]: RpcArea<ApiAreas[Area]> };

/** Ids are the database's UUIDs; anything else cannot exist. */
export const idSchema = z.uuid({ error: "not_found" });

/** A method without arguments. */
export const noArgs = z.tuple([]);
