/**
 * Passes the website's live-search requests on to the United search worker on
 * this computer (see worker/). Only the worker's own routes go through, and the
 * shared secret never leaves the server.
 *
 * Saved sign-ins are the exception. A United account's email and password are
 * kept in the website's database (encrypted; see src/server/united-credentials),
 * not on the worker. So this route also:
 *   - stores and forgets a saved sign-in itself (accounts/:id/credentials),
 *     and tells the worker to keep or drop its in-memory copy;
 *   - hands the worker the decrypted sign-in when a sign-in is asked for;
 *   - adds the saved email to the accounts in /status, for the admin panel;
 *   - forgets the saved sign-in when the account is removed.
 * The password is never sent back to the browser.
 *
 * On the database (DATA_SOURCE "api") every request needs a signed-in team
 * member: searching needs "workspace.use", everything about the accounts
 * "accounts.manage". On demo data there is no real sign-in to check, so keep a
 * demo website on this computer.
 */
import type { NextRequest } from "next/server";
import type { AwardWorkerStatus } from "@/core/award-search";
import type { Permission } from "@/core/permissions";
import type { User } from "@/core/types";
import { DATA_SOURCE } from "@/lib/env";
import { errorResponse } from "@/server/rpc/handle";
import { requirePermission, requireUser } from "@/server/session";
import {
  clearUnitedCredential,
  credentialEmails,
  credentialFor,
  setUnitedCredential,
} from "@/server/united-credentials";

const DEFAULT_WORKER_URL = "http://127.0.0.1:4100";
/** A search waits its turn and then loads United's page: allow a few minutes. */
const TIMEOUT_MS = 4 * 60_000;
const MAX_BODY_LENGTH = 10_000;

const ALLOWED: ReadonlyArray<{ method: string; path: RegExp }> = [
  { method: "GET", path: /^status$/ },
  { method: "POST", path: /^settings$/ },
  { method: "POST", path: /^accounts$/ },
  { method: "DELETE", path: /^accounts\/[\w-]{1,64}$/ },
  { method: "POST", path: /^accounts\/[\w-]{1,64}\/(sign-in|close-window|clear-ban|code)$/ },
  { method: "POST", path: /^accounts\/[\w-]{1,64}\/credentials$/ },
  { method: "DELETE", path: /^accounts\/[\w-]{1,64}\/credentials$/ },
  { method: "POST", path: /^search$/ },
];

type Context = RouteContext<"/api/united/[...path]">;

function problem(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

function workerBase(): string {
  return process.env.UNITED_WORKER_URL ?? DEFAULT_WORKER_URL;
}

/** One call to the worker with the shared secret. Returns null when it cannot be reached. */
async function callWorker(
  method: string,
  workerPath: string,
  secret: string,
  body: string | undefined,
): Promise<Response | null> {
  try {
    return await fetch(`${workerBase()}/${workerPath}`, {
      method,
      headers: {
        authorization: `Bearer ${secret}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

/**
 * Keeping the worker's saved sign-ins alive across its restarts.
 *
 * The worker can sign an account in by itself, but it holds the email and
 * password only in memory, so a restart wipes them and it goes back to needing
 * someone to press "Sign in". The passwords themselves live here, in the
 * database (encrypted). So whenever we notice the worker is a new run — its
 * `x-worker-instance` changes — we hand it a fresh copy of every saved sign-in,
 * and its own auto sign-in works again without anyone doing anything.
 */
let reconciledInstance: string | null = null;
let reconciling: Promise<void> | null = null;

async function reconcileWorkerSignIns(instanceId: string | null, secret: string): Promise<void> {
  // No header means an older worker (or none): leave it as it was, no change.
  if (instanceId === null || instanceId === reconciledInstance) return;
  // One pass at a time; a second caller just waits for the one already running.
  if (reconciling !== null) return reconciling;
  reconciling = (async () => {
    for (const accountId of (await credentialEmails()).keys()) {
      const cred = await credentialFor(accountId);
      if (cred === null) continue;
      // Best effort: a push the worker misses just means that account signs in
      // by hand, exactly as before. A real restart gets a new id and retries.
      await callWorker(
        "POST",
        `accounts/${accountId}/credentials`,
        secret,
        JSON.stringify({ email: cred.email.trim(), password: cred.password }),
      );
    }
    reconciledInstance = instanceId;
  })()
    .catch((error: unknown) => {
      console.error("Could not hand the worker its saved sign-ins:", error);
    })
    .finally(() => {
      reconciling = null;
    });
  return reconciling;
}

/** The running worker's instance id (from a quick status call), or null when unreachable. */
async function workerInstance(secret: string): Promise<string | null> {
  const answer = await callWorker("GET", "status", secret, undefined);
  return answer?.headers.get("x-worker-instance") ?? null;
}

/** The `{id, action}` of an `accounts/:id[/:action]` path, or null for anything else. */
function accountRoute(workerPath: string): { id: string; action: string | undefined } | null {
  const parts = workerPath.split("/");
  if (parts[0] !== "accounts" || parts[1] === undefined) return null;
  return { id: parts[1], action: parts[2] };
}

/** Stores or forgets a saved sign-in, then tells the worker to keep or drop its copy. */
async function handleCredentials(
  request: NextRequest,
  accountId: string,
  user: User | null,
  secret: string,
): Promise<Response> {
  // Saved sign-ins live in the database, which only the real website has.
  if (DATA_SOURCE !== "api" || user === null) return problem(404, "Not found.");
  try {
    if (request.method === "DELETE") {
      await clearUnitedCredential(accountId);
      await callWorker("DELETE", `accounts/${accountId}/credentials`, secret, undefined);
      return Response.json({ ok: true });
    }
    const raw = await request.text();
    if (raw.length > MAX_BODY_LENGTH) return problem(413, "Too large.");
    const body: unknown = JSON.parse(raw || "{}");
    const email = typeof body === "object" && body !== null ? (body as { email?: unknown }).email : undefined;
    const password =
      typeof body === "object" && body !== null ? (body as { password?: unknown }).password : undefined;
    if (typeof email !== "string" || typeof password !== "string") {
      return problem(400, "An email and a password are needed.");
    }
    await setUnitedCredential(accountId, email, password, user.id);
    // Best effort: a running worker keeps an in-memory copy so it can sign in
    // again by itself. If it is offline, the next sign-in hands it the copy.
    await callWorker(
      "POST",
      `accounts/${accountId}/credentials`,
      secret,
      JSON.stringify({ email: email.trim(), password }),
    );
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Adds the saved email to each account in a /status answer, for the admin panel. */
async function enrichStatus(text: string): Promise<string> {
  try {
    const status = JSON.parse(text) as AwardWorkerStatus;
    const emails = await credentialEmails();
    status.accounts = status.accounts.map((account) => ({
      ...account,
      credentialEmail: emails.get(account.id) ?? null,
    }));
    return JSON.stringify(status);
  } catch {
    // A body that is not the expected status (an error, say) is passed on as-is.
    return text;
  }
}

async function forward(request: NextRequest, context: Context): Promise<Response> {
  const { path } = await context.params;
  const workerPath = path.join("/");
  const allowed = ALLOWED.some(
    (rule) => rule.method === request.method && rule.path.test(workerPath),
  );
  if (!allowed) return problem(404, "Not found.");

  let user: User | null = null;
  if (DATA_SOURCE === "api") {
    const permission: Permission = workerPath === "search" ? "workspace.use" : "accounts.manage";
    try {
      user = await requireUser();
      requirePermission(user, permission);
    } catch (error) {
      return errorResponse(error);
    }
  }

  const secret = process.env.UNITED_WORKER_SECRET;
  if (!secret) return problem(503, "The search worker is not set up (UNITED_WORKER_SECRET).");

  const route = accountRoute(workerPath);

  // Saved sign-ins are stored here, not on the worker.
  if (route?.action === "credentials") {
    return handleCredentials(request, route.id, user, secret);
  }

  let body = request.method === "POST" ? await request.text() : undefined;
  if (body !== undefined && body.length > MAX_BODY_LENGTH) return problem(413, "Too large.");

  // Hands the worker the saved email and password so it signs in by itself.
  if (route?.action === "sign-in" && DATA_SOURCE === "api") {
    const stored = await credentialFor(route.id);
    if (stored !== null) body = JSON.stringify(stored);
  }

  // Before a search, make sure the worker still has every saved sign-in (it may
  // have restarted since the last one), so it can sign an account back in by
  // itself rather than leaving the search with "no account is ready".
  if (workerPath === "search" && DATA_SOURCE === "api") {
    await reconcileWorkerSignIns(await workerInstance(secret), secret);
  }

  const answer = await callWorker(request.method, workerPath, secret, body);
  if (answer === null) return problem(503, "The search worker is not running.");

  // Any reply tells us which worker run answered; if it is a new one, re-hand it
  // the saved sign-ins in the background so the admin panel recovers too.
  if (DATA_SOURCE === "api") {
    void reconcileWorkerSignIns(answer.headers.get("x-worker-instance"), secret);
  }

  // The account is gone on the worker; drop its saved sign-in too.
  if (
    request.method === "DELETE" &&
    route !== null &&
    route.action === undefined &&
    answer.ok &&
    DATA_SOURCE === "api"
  ) {
    await clearUnitedCredential(route.id).catch(() => undefined);
  }

  let text = await answer.text();
  if (answer.ok && request.method === "GET" && workerPath === "status" && DATA_SOURCE === "api") {
    text = await enrichStatus(text);
  }
  return new Response(text, {
    status: answer.status,
    headers: { "content-type": "application/json" },
  });
}

export function GET(request: NextRequest, context: Context): Promise<Response> {
  return forward(request, context);
}

export function POST(request: NextRequest, context: Context): Promise<Response> {
  return forward(request, context);
}

export function DELETE(request: NextRequest, context: Context): Promise<Response> {
  return forward(request, context);
}
