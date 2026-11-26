import "server-only";

/**
 * The two ways the server talks to Supabase Auth:
 *  - `sessionAuth()` acts for the person making the request: it verifies the
 *    Supabase access token they send in the Authorization header (see
 *    session.ts), with a stateless client that keeps no session of its own;
 *  - `adminAuth()` uses the secret key to create, change and remove team
 *    accounts. It must never be reachable from a browser.
 */
import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "./env";

export function sessionAuth() {
  const client = createClient(serverEnv.supabaseUrl(), serverEnv.publishableKey(), {
    // No session of its own: the token to verify is passed to getClaims().
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client.auth;
}

export function adminAuth() {
  const client = createClient(serverEnv.supabaseUrl(), serverEnv.secretKey(), {
    // The server keeps no session of its own: every call carries the secret key.
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client.auth.admin;
}
