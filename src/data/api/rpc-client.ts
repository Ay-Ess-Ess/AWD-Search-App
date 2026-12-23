/**
 * Calls the website's API from the browser: POST /api/rpc/<area>/<method>
 * with the method's arguments. Answers come back as { data } or { error },
 * and an error becomes an `AppError` with the same code the demo data
 * source would have used, so screens handle both the same way.
 */
import { RPC_PATH, TIME_ZONE_HEADER } from "@/core/api-protocol";
import { AppError, isAppErrorCode } from "@/core/errors";
import { API_BASE_URL } from "@/lib/env";
import type { DataSource } from "../ports";
import { authToken } from "./supabase-browser";

/** The parts of the data contract the API answers (see src/server/rpc/define.ts). */
type ApiAreas = Pick<
  DataSource,
  "airlines" | "rules" | "searches" | "options" | "settings" | "team" | "audit" | "dashboard"
>;

/** Reads `{ data }` or `{ error }` from an answer. */
export async function readAnswer(response: Response): Promise<unknown> {
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && typeof body === "object" && body !== null && "data" in body) {
    return body.data;
  }
  const code = typeof body === "object" && body !== null && "error" in body ? body.error : null;
  throw new AppError(isAppErrorCode(code) ? code : "unknown");
}

/**
 * How long to wait for one API answer before giving up. Without a deadline a
 * stuck server — one that accepts the connection but never replies — leaves the
 * screen loading forever. With it the call fails instead, so React Query retries
 * a read once (see createQueryClient) and otherwise the screen shows its Retry
 * button. A write is not retried automatically, so it can never be sent twice.
 * Long enough to cover a cold database waking up.
 */
const REQUEST_TIMEOUT_MS = 20_000;

async function call(area: string, method: string, args: unknown[]): Promise<unknown> {
  const token = await authToken();
  const headers: Record<string, string> = {
    "content-type": "application/json",
    [TIME_ZONE_HEADER]: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${RPC_PATH}/${area}/${method}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ args }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    // Offline, the server could not be reached, or it did not answer in time.
    throw new AppError("unknown");
  }
  return readAnswer(response);
}

/**
 * One method of the data contract, answered by the API. The method name
 * must exist in the contract; what comes back is trusted to match it, as the
 * server builds it from the same types.
 */
export function apiMethod<
  Area extends keyof ApiAreas,
  Method extends keyof ApiAreas[Area] & string,
>(area: Area, method: Method): ApiAreas[Area][Method] {
  const run = (...args: unknown[]) => call(area, method, args);
  return run as ApiAreas[Area][Method];
}
