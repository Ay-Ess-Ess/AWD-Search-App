/**
 * Live search through the United search worker. It calls the website's own
 * /api/united routes, which pass each request on to the worker program on
 * the home computer (see src/app/api/united and worker/).
 *
 * Permissions are checked with `authorize` before every call on demo data;
 * on the database the routes check the signed-in person themselves.
 */
import type {
  AwardAccount,
  AwardSearchResult,
  AwardWorkerStatus,
  LiveSearchStatus,
} from "@/core/award-search";
import { AppError } from "@/core/errors";
import type { Permission } from "@/core/permissions";
import type { Id, LegQuery } from "@/core/types";
import { API_BASE_URL } from "@/lib/env";
import { authToken } from "../api/supabase-browser";
import type { LiveSearchPort } from "../ports";

const API = `${API_BASE_URL}/api/united`;
/** A search waits its turn and then loads United's page: allow a few minutes. */
const SEARCH_TIMEOUT_MS = 4 * 60_000;
/** Opening a Chrome window on the worker computer takes a few seconds. */
const ACTION_TIMEOUT_MS = 30_000;

type Authorize = (permission: Permission) => Promise<void>;

interface Answer {
  status: number;
  body: unknown;
}

/**
 * Null when the worker (or the website's route to it) could not be reached.
 * Rejects when the route refused the person (signed out, or a role without
 * the permission), so that is never mistaken for a stopped worker.
 */
async function callWorker(
  method: "GET" | "POST" | "DELETE",
  path: string,
  timeoutMs: number,
  body?: unknown,
): Promise<Answer | null> {
  const token = await authToken();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token !== null) headers.authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`${API}/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return null;
  }
  if (response.status === 401) throw new AppError("unauthenticated");
  if (response.status === 403) throw new AppError("forbidden");
  if (response.status === 502 || response.status === 503 || response.status === 504) return null;
  return { status: response.status, body: await response.json().catch(() => null) };
}

function accountPath(accountId: Id): string {
  return `accounts/${encodeURIComponent(accountId)}`;
}

function offline(): AwardSearchResult {
  return { ok: false, reason: "worker_offline", accountId: null, accountLabel: null, detail: null };
}

/** Turns a refused account action into the error the screens understand. */
function requireSuccess(answer: Answer | null): void {
  if (answer === null) throw new AppError("unknown", "The search worker is not running.");
  if (answer.status === 404) throw new AppError("not_found");
  if (answer.status === 409) throw new AppError("conflict");
  if (answer.status === 400) throw new AppError("invalid_input");
  if (answer.status >= 300) throw new AppError("unknown");
}

export function createWorkerLiveSearchPort(authorize: Authorize): LiveSearchPort {
  async function accountAction(path: string, method: "POST" | "DELETE", body?: unknown) {
    await authorize("accounts.manage");
    requireSuccess(await callWorker(method, path, ACTION_TIMEOUT_MS, body));
  }

  return {
    async searchLeg(airlineCode: string, leg: LegQuery): Promise<AwardSearchResult> {
      await authorize("workspace.use");
      const answer = await callWorker("POST", "search", SEARCH_TIMEOUT_MS, { airlineCode, leg });
      if (answer === null || answer.status !== 200) return offline();
      return answer.body as AwardSearchResult;
    },

    async getStatus(): Promise<LiveSearchStatus> {
      await authorize("accounts.manage");
      const answer = await callWorker("GET", "status", ACTION_TIMEOUT_MS);
      if (answer === null || answer.status !== 200) return { online: false };
      return { online: true, worker: answer.body as AwardWorkerStatus };
    },

    async addAccount(label: string, airlineCode: string): Promise<AwardAccount> {
      await authorize("accounts.manage");
      const answer = await callWorker("POST", "accounts", ACTION_TIMEOUT_MS, {
        label,
        airlineCode,
      });
      requireSuccess(answer);
      return (answer as Answer).body as AwardAccount;
    },
    removeAccount: (accountId: Id) => accountAction(accountPath(accountId), "DELETE"),
    openSignIn: (accountId: Id) => accountAction(`${accountPath(accountId)}/sign-in`, "POST"),
    submitSignInCode: (accountId: Id, code: string) =>
      accountAction(`${accountPath(accountId)}/code`, "POST", { code }),
    closeWindow: (accountId: Id) => accountAction(`${accountPath(accountId)}/close-window`, "POST"),
    clearBan: (accountId: Id) => accountAction(`${accountPath(accountId)}/clear-ban`, "POST"),
    setCredentials: (accountId: Id, email: string, password: string) =>
      accountAction(`${accountPath(accountId)}/credentials`, "POST", { email, password }),
    clearCredentials: (accountId: Id) =>
      accountAction(`${accountPath(accountId)}/credentials`, "DELETE"),

    async setIdleMinutes(minutes: number): Promise<void> {
      await authorize("accounts.manage");
      requireSuccess(
        await callWorker("POST", "settings", ACTION_TIMEOUT_MS, { idleMinutes: minutes }),
      );
    },

    async setMaxConcurrentSearches(max: number): Promise<void> {
      await authorize("accounts.manage");
      requireSuccess(
        await callWorker("POST", "settings", ACTION_TIMEOUT_MS, { maxConcurrentSearches: max }),
      );
    },

    async setMaxSearchesPerAccount(max: number): Promise<void> {
      await authorize("accounts.manage");
      requireSuccess(
        await callWorker("POST", "settings", ACTION_TIMEOUT_MS, { maxSearchesPerAccount: max }),
      );
    },
  };
}
