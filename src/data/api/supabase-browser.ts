/**
 * The browser's connection to Supabase Auth: sign in, sign out, change one's
 * password, and read the current access token (`authToken`) that every API
 * request carries as a Bearer token for the website's server to verify. The
 * browser never reads the database itself (see supabase/migrations).
 */
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_BROWSER_CONFIG } from "@/lib/env";

export function browserAuth() {
  // Created once per page and reused (the package keeps a single client).
  return createBrowserClient(SUPABASE_BROWSER_CONFIG.url, SUPABASE_BROWSER_CONFIG.publishableKey)
    .auth;
}

/**
 * The current Supabase access token, sent to the API as a Bearer token so the
 * website's server can verify who is asking. Null when nobody is signed in (or
 * Supabase is not configured, as in demo mode).
 */
export async function authToken(): Promise<string | null> {
  try {
    const { data } = await browserAuth().getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}
