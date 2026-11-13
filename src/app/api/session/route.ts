/**
 * Who is signed in: { "data": { "user": … } } or { "data": null }.
 * Signing in and out happens in the browser with Supabase Auth; this is how
 * the website learns whether that person is on the team, and with which role.
 */
import { connection } from "next/server";
import { errorResponse } from "@/server/rpc/handle";
import { signedInUser } from "@/server/session";

export async function GET(): Promise<Response> {
  // The answer depends on the request's cookies: never build it ahead of time.
  await connection();
  try {
    const user = await signedInUser();
    return Response.json({ data: user === null ? null : { user } });
  } catch (error) {
    return errorResponse(error);
  }
}
