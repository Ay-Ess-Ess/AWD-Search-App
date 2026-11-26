/**
 * The Next.js entry for the United worker proxy. All of the logic is
 * framework-agnostic in src/server/united-proxy.ts (shared with the standalone
 * backend); this just hands it the Web request and the sub-path after
 * /api/united.
 */
import type { NextRequest } from "next/server";
import { handleUnited } from "@/server/united-proxy";

type Context = RouteContext<"/api/united/[...path]">;

async function forward(request: NextRequest, context: Context): Promise<Response> {
  const { path } = await context.params;
  return handleUnited(request, path.join("/"));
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
