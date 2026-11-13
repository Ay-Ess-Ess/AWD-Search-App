import "server-only";

/**
 * The server's secret settings. The names are the ones Vercel's Supabase
 * integration sets, so a Vercel deployment needs nothing extra; locally they
 * come from .env.local (see .env.example).
 *
 * Each is read when first needed, not when the file loads: the build runs
 * without them.
 */
function required(name: string, value: string | undefined): string {
  if (value === undefined || value === "") {
    throw new Error(`${name} is not set. See .env.example.`);
  }
  return value;
}

export const serverEnv = {
  /** The pooled database address (port 6543), for the website's queries. */
  postgresUrl: () => required("POSTGRES_URL", process.env.POSTGRES_URL),
  supabaseUrl: () =>
    required("SUPABASE_URL", process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL),
  /** The public key: safe in a browser, only signs people in. */
  publishableKey: () =>
    required(
      "SUPABASE_PUBLISHABLE_KEY",
      process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
  /** Full access to Supabase Auth (creating and removing accounts). Never sent to a browser. */
  secretKey: () => required("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY),
};
