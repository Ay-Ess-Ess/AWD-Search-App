import "server-only";

/**
 * The two ways the server talks to Supabase Auth:
 *  - `sessionAuth()` acts for the person making the request: it reads their
 *    sign-in cookies (and refreshes them when needed);
 *  - `adminAuth()` uses the secret key to create, change and remove team
 *    accounts. It must never be reachable from a browser.
 */
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { serverEnv } from "./env";

export async function sessionAuth() {
  const cookieStore = await cookies();
  const client = createServerClient(serverEnv.supabaseUrl(), serverEnv.publishableKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      },
    },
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
