// Load .env.local before anything reads the environment (keep this import first).
import "./load-env";

/**
 * The standalone backend API: the same HTTP contract the Next.js /api/* routes
 * serve — RPC (/api/rpc), the session check (/api/session) and the United worker
 * proxy (/api/united) — as a small Hono service on its own origin.
 *
 * Run it with `npm run backend` (which also sets --conditions=react-server so
 * the `server-only` guard in src/server resolves to a no-op outside Next). Auth
 * is a Supabase access token in the Authorization header (not a cookie), so CORS
 * needs no credentials; set ALLOWED_ORIGIN to the website's origin(s) in
 * production. See docs/going-live.md (Phase 3).
 */
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { DATA_SOURCE } from "@/lib/env";
import { handleRpc } from "@/server/rpc/handle";
import { sessionResponse } from "@/server/session-response";
import { handleUnited } from "@/server/united-proxy";
import { rateLimit } from "./rate-limit";

// The worker proxy only enforces sign-in when DATA_SOURCE is "api"; running the
// real backend on demo data would leave it open, so refuse to start that way.
if (DATA_SOURCE !== "api") {
  console.error(
    "The backend needs NEXT_PUBLIC_DATA_SOURCE=api (set it, or set NEXT_PUBLIC_SUPABASE_URL). " +
      `Got "${DATA_SOURCE}".`,
  );
  process.exit(1);
}

/** A non-negative integer from the environment, or the fallback (0 disables). */
function limitFrom(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

const app = new Hono();

// The website calls the API cross-origin with a Bearer token. List the allowed
// website origin(s) in ALLOWED_ORIGIN (comma-separated); "*" is for local dev.
const origins = (process.env.ALLOWED_ORIGIN ?? "*")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(
  "/api/*",
  cors({
    origin: origins.length === 1 && origins[0] === "*" ? "*" : origins,
    allowHeaders: ["authorization", "content-type", "x-time-zone"],
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    maxAge: 86_400,
  }),
);

// Per-IP rate limiting (after CORS so preflights pass free, before the routes so
// auth and the worker are shielded). The search endpoint hits real Chrome, so it
// gets its own tighter bucket. Both default generously — they cap floods, not
// legitimate use — and a limit of 0 disables a bucket. Tune with the env vars.
const RPC_LIMIT = limitFrom("RATE_LIMIT_RPC_PER_MIN", 300);
const SEARCH_LIMIT = limitFrom("RATE_LIMIT_SEARCH_PER_MIN", 120);
app.use(
  "/api/*",
  rateLimit((c) => {
    if (c.req.method === "OPTIONS") return null;
    return c.req.method === "POST" && c.req.path === "/api/united/search"
      ? { bucket: "search", limit: SEARCH_LIMIT }
      : { bucket: "api", limit: RPC_LIMIT };
  }),
);

app.post("/api/rpc/:area/:method", (c) =>
  handleRpc(c.req.raw, c.req.param("area"), c.req.param("method")),
);
app.get("/api/session", (c) => sessionResponse(c.req.raw));
app.all("/api/united/*", (c) =>
  handleUnited(c.req.raw, c.req.path.replace(/^\/api\/united\//, "")),
);

const port = Number(process.env.PORT ?? 8080);
serve({ fetch: app.fetch, port });
console.log(`Milepost API on http://localhost:${port} (data source: ${DATA_SOURCE})`);
