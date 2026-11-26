import "server-only";

/**
 * The /api/session answer: { "data": { "user": … } } or { "data": null }, read
 * from the request's Bearer token. Framework-agnostic so the Next.js route and
 * the standalone backend (backend/main.ts) share it.
 */
import { errorResponse } from "./rpc/handle";
import { bearerToken, signedInUser } from "./session";

export async function sessionResponse(request: Request): Promise<Response> {
  try {
    const user = await signedInUser(bearerToken(request));
    return Response.json({ data: user === null ? null : { user } });
  } catch (error) {
    return errorResponse(error);
  }
}
