/**
 * Passes the website's live-search requests on to the United search worker
 * on this computer (see worker/). Only the worker's own routes go through,
 * and the shared secret never leaves the server. United passwords pass
 * through here to the worker, which keeps them encrypted and never returns them.
 *
 * On the database (DATA_SOURCE "api") every request needs a signed-in team
 * member: searching needs "workspace.use", everything about the accounts
 * "accounts.manage". On demo data there is no real sign-in to check, so keep
 * a demo website on this computer.
 */
import type { NextRequest } from "next/server";
import type { Permission } from "@/core/permissions";
import { DATA_SOURCE } from "@/lib/env";
import { errorResponse } from "@/server/rpc/handle";
import { requirePermission, requireUser } from "@/server/session";

const DEFAULT_WORKER_URL = "http://127.0.0.1:4100";
/** A search waits its turn and then loads United's page: allow a few minutes. */
const TIMEOUT_MS = 4 * 60_000;
const MAX_BODY_LENGTH = 10_000;

const ALLOWED: ReadonlyArray<{ method: string; path: RegExp }> = [
  { method: "GET", path: /^status$/ },
  { method: "POST", path: /^accounts$/ },
  { method: "DELETE", path: /^accounts\/[\w-]{1,64}$/ },
  { method: "POST", path: /^accounts\/[\w-]{1,64}\/(password|sign-in|code|clear-ban)$/ },
  { method: "POST", path: /^search$/ },
];

type Context = RouteContext<"/api/united/[...path]">;

function problem(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

async function forward(request: NextRequest, context: Context): Promise<Response> {
  const { path } = await context.params;
  const workerPath = path.join("/");
  const allowed = ALLOWED.some(
    (rule) => rule.method === request.method && rule.path.test(workerPath),
  );
  if (!allowed) return problem(404, "Not found.");

  if (DATA_SOURCE === "api") {
    const permission: Permission = workerPath === "search" ? "workspace.use" : "accounts.manage";
    try {
      requirePermission(await requireUser(), permission);
    } catch (error) {
      return errorResponse(error);
    }
  }

  const secret = process.env.UNITED_WORKER_SECRET;
  if (!secret) return problem(503, "The search worker is not set up (UNITED_WORKER_SECRET).");
  const workerUrl = process.env.UNITED_WORKER_URL ?? DEFAULT_WORKER_URL;

  const body = request.method === "POST" ? await request.text() : undefined;
  if (body !== undefined && body.length > MAX_BODY_LENGTH) return problem(413, "Too large.");

  try {
    const answer = await fetch(`${workerUrl}/${workerPath}`, {
      method: request.method,
      headers: {
        authorization: `Bearer ${secret}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return new Response(await answer.text(), {
      status: answer.status,
      headers: { "content-type": "application/json" },
    });
  } catch {
    return problem(503, "The search worker is not running.");
  }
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
