/**
 * Who is signed in: { "data": { "user": … } } or { "data": null }.
 * Signing in and out happens in the browser with Supabase Auth; this is how
 * the website learns whether that person is on the team, and with which role.
 * The answer itself is built in src/server/session-response (shared with the
 * standalone backend).
 */
import { connection } from "next/server";
import { sessionResponse } from "@/server/session-response";

export async function GET(request: Request): Promise<Response> {
  // The answer depends on the request's token: never build it ahead of time.
  await connection();
  return sessionResponse(request);
}
