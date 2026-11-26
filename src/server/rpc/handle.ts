import "server-only";

/**
 * Runs one API request: POST /api/rpc/<area>/<method> with { "args": [...] }.
 * The answer is { "data": … } or, for a refusal, { "error": "<AppErrorCode>" }
 * with a matching HTTP status. The browser turns the code back into an
 * AppError (src/data/api/rpc-client.ts).
 *
 * The order of the checks matters: who is asking, then whether they may,
 * then what they sent. A stranger learns nothing about the arguments.
 */
import type { z } from "zod";
import { TIME_ZONE_HEADER } from "@/core/api-protocol";
import { AppError, type AppErrorCode } from "@/core/errors";
import type { Permission } from "@/core/permissions";
import { bearerToken, requirePermission, requireUser } from "../session";
import type { Call } from "./define";
import { RPC_TABLE } from "./table";

const STATUS: Record<AppErrorCode, number> = {
  unauthenticated: 401,
  invalid_credentials: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  invalid_input: 400,
  unknown: 500,
};

/**
 * Any method, seen from the outside. The table's exact types are checked
 * where the table is written; here the arguments have just come out of
 * `args.safeParse`, so they fit the method they were checked for.
 */
interface AnyRpcMethod {
  permission: Permission;
  args: z.ZodType<unknown[]>;
  run(call: Call, ...args: unknown[]): Promise<unknown>;
}

function findMethod(areaName: string, methodName: string): AnyRpcMethod | null {
  // Own properties only: "constructor" or "__proto__" must not count as a method.
  if (!Object.hasOwn(RPC_TABLE, areaName)) return null;
  const area: object = RPC_TABLE[areaName as keyof typeof RPC_TABLE];
  if (!Object.hasOwn(area, methodName)) return null;
  return (area as Record<string, unknown>)[methodName] as AnyRpcMethod;
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    if (error.code === "unknown") console.error("API error:", error.message);
    return Response.json({ error: error.code }, { status: STATUS[error.code] });
  }
  // Database and network failures: logged for the developer, never shown to the person.
  console.error("API error:", error);
  return Response.json({ error: "unknown" }, { status: STATUS.unknown });
}

export async function handleRpc(
  request: Request,
  areaName: string,
  methodName: string,
): Promise<Response> {
  try {
    const method = findMethod(areaName, methodName);
    if (method === null) throw new AppError("not_found");

    // A form on another website cannot send JSON without the browser asking
    // this server first, so requiring JSON keeps such forms out.
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new AppError("invalid_input");
    }

    const user = await requireUser(bearerToken(request));
    requirePermission(user, method.permission);

    const body: unknown = await request.json().catch(() => null);
    const rawArgs =
      typeof body === "object" && body !== null && "args" in body ? body.args : undefined;
    const args = method.args.safeParse(rawArgs);
    if (!args.success) throw new AppError("invalid_input");

    const timeZone = request.headers.get(TIME_ZONE_HEADER) ?? "UTC";
    const call: Call = {
      user,
      now: new Date(),
      timeZone: isValidTimeZone(timeZone) ? timeZone : "UTC",
    };
    const data = await method.run(call, ...args.data);
    // `undefined` (a method without an answer) does not survive JSON, `null` does.
    return Response.json({ data: data ?? null });
  } catch (error) {
    return errorResponse(error);
  }
}
