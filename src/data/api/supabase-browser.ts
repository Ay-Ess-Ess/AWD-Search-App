/**
 * The browser's connection to Supabase Auth, used only to sign in, sign out
 * and change one's password. It keeps the sign-in in cookies, which the
 * website's server reads on every API request. The browser never reads the
 * database itself (see supabase/migrations).
 */
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_BROWSER_CONFIG } from "@/lib/env";

export function browserAuth() {
  // Created once per page and reused (the package keeps a single client).
  return createBrowserClient(SUPABASE_BROWSER_CONFIG.url, SUPABASE_BROWSER_CONFIG.publishableKey)
    .auth;
}
