# Milepost — Go-Live & Backend-Split Plan

**Goal:** take Milepost from a single Next.js app into three independently deployable services —
a **website (frontend)**, a **backend API**, and the **search worker** — plus managed **Supabase**,
so the backend is a real API your website (and, later, anything else) connects to over HTTP.

This document is written for whoever implements the deployment (you). It assumes the code as it
stands today. File references are `path:line` and clickable in the editor.

> **Status (kept up to date):** chosen path = **managed hosting** (Vercel frontend + Fly/Railway
> backend — see Appendix B) with a **true separate API** (Phases 1–3). **Phase 1 is implemented and
> verified** (configurable API base URL, no behavior change yet). Phases 2+ are still to do.

---

## 1. Where we are today

Milepost is **one Next.js 16.4 app** (React client + `/api/*` route handlers in the same process)
talking to **Supabase** (Auth + Postgres) and to a **separate worker** over HTTP.

```
                         ┌──────────────────────────── one Next.js app ───────────────────────────┐
  Browser ──────────────▶│  React screens (src/features, src/app)                                  │
    │  (sign in direct)   │     │                                                                   │
    │                     │     ▼  getDataSource()  (src/data/index.ts, switched by DATA_SOURCE)    │
    │                     │   /api/rpc/<area>/<method>   ──▶  src/server/rpc/* (handlers)           │
    │                     │   /api/session               ──▶  src/server/session.ts                 │
    │                     │   /api/united/<path>         ──▶  proxy ──┐                             │
    │                     └───────────────────────────────────────────┼─────────────────────────────┘
    │                                                                  │
    ▼                                                                  ▼
 Supabase Auth  ◀── cookies ──  src/server/supabase.ts          Worker (Node + Playwright)
 Supabase Postgres ◀── POSTGRES_URL ── src/server/db.ts         real Chrome, home machine
```

**What is already good (the seams exist):**

- The frontend only ever reaches data through `getDataSource()` ([src/data/index.ts](../src/data/index.ts)),
  switched by `NEXT_PUBLIC_DATA_SOURCE` (`api` | `mock`).
- Frontend→backend is already **RPC-over-HTTP**: `POST /api/rpc/<area>/<method>` with `{args}` →
  `{data}` / `{error}` ([src/data/api/rpc-client.ts](../src/data/api/rpc-client.ts)).
- The dispatcher `handleRpc(request, area, method)` is **already a framework-agnostic `(Request)→Response`**
  ([src/server/rpc/handle.ts](../src/server/rpc/handle.ts)). The area handlers are plain TypeScript.
- Authorization is **pure app code** (`can(role, permission)` + a `permission` on every RPC method),
  **not** Postgres RLS. Every table has RLS enabled with **no policies** and `revoke … from anon,
  authenticated`, so the browser cannot read the DB directly — all access is the Node server using the
  privileged `POSTGRES_URL`. **Nothing authz-related is trapped in the database.**
- The worker is **already a separate service** with its own HTTP API and bearer-token auth.

**The only real coupling to Next.js on the server** is one line: `cookies()` from `next/headers` in
[src/server/supabase.ts:12](../src/server/supabase.ts#L12) (`sessionAuth()`). Everything else in
`src/server/**` is plain TS over `postgres`, `@supabase/supabase-js`, `node:crypto`, `zod`, `@/core/*`.

### The backend's public surface (what becomes "the API")

RPC areas and their permissions (from `src/server/rpc/*`):

| Area | Methods | Permission(s) |
|---|---|---|
| `airlines` | list, setEnabled | `workspace.use`, `airlines.manage` |
| `rules` | list, create, revise, remove, undo | `workspace.use`, `pricing.manage` |
| `searches` | list, create | `workspace.use` |
| `options` | list, clearAll | `workspace.use`, `results.manage` |
| `settings` | get, update | `workspace.use` (+ per-field checks) |
| `team` | list, invite, setRole, remove, resetPassword | `workspace.use` … `team.manage` / `team.manage_roles` |
| `audit` | list | `audit.view` |
| `dashboard` | getStats | `admin.view` |

Plus two **non-RPC** HTTP surfaces: `GET /api/session` (who am I) and `/api/united/*` (the worker proxy,
which also reads/writes encrypted United credentials in Postgres and reconciles them to the worker).

### The three things that make a split non-trivial (all pinned down)

1. **Relative URLs, not configurable.** `RPC_PATH = "/api/rpc"`, `SESSION_PATH = "/api/session"`
   ([src/core/api-protocol.ts:9](../src/core/api-protocol.ts#L9)), and `API = "/api/united"`
   ([src/data/worker/live-search-port.ts:20](../src/data/worker/live-search-port.ts#L20)). There is **no**
   `NEXT_PUBLIC_API_URL`. The browser assumes the API is same-origin.
2. **Auth is Supabase session cookies read server-side.** The browser signs in directly with Supabase
   (publishable key, [src/data/api/supabase-browser.ts](../src/data/api/supabase-browser.ts)); Supabase
   stores the session in cookies; the backend reads them to verify each request
   ([src/server/session.ts](../src/server/session.ts)). Cookies don't cross origins without work.
3. **No CORS and no `output: standalone`.** `next.config.ts` defines no `headers()`/`rewrites()` and
   produces a full `next start` server, not a lean bundle or static export.

And the **hard physical constraint**: the worker runs **real Chrome with `headless: false`**
([worker/browser.ts:10](../worker/browser.ts#L10)) — it needs a desktop/GUI and (per prior findings)
United blocks cloud/datacenter IPs. **The worker must stay on a home/desktop machine.** This never
changes, regardless of how the other two services are hosted.

---

## 2. Target architecture

Three deployables + managed Supabase. Browser talks to the **backend API** over HTTPS on its own origin;
the backend holds every secret and is the only thing that talks to Postgres and the worker.

```
                    https://app.milepost.xyz                 https://api.milepost.xyz
  ┌─────────┐       ┌───────────────────────┐   HTTPS   ┌────────────────────────────┐
  │ Browser │──────▶│  Website (frontend)    │──────────▶│  Backend API (Node/Hono)   │
  │         │       │  Next.js, static or SSR│  Bearer   │  /rpc /session /united/*   │
  │         │       └───────────────────────┘  token    │  CORS, all secrets         │
  │         │                                            └───────┬───────────┬────────┘
  │         │  sign in / refresh (direct)                        │           │
  │         │─────────────────▶  Supabase Auth  ◀── verify token │           │ private tunnel
  │         │                    Supabase Postgres ◀── POSTGRES_URL           │ (Tailscale/CF)
  └─────────┘                                                                 ▼
                                                              Worker (home machine, GUI Chrome)
```

**Key design choices (recommended; see §3 for the trade-offs):**

- **Auth across origins = Supabase access token in an `Authorization: Bearer` header**, not cookies.
  The browser already holds the token (supabase-js); attach it to every backend call; the backend
  verifies it with `supabase.auth.getUser(token)`. This deletes the one `next/headers` coupling and
  sidesteps every cross-domain-cookie pitfall (SameSite, third-party-cookie blocking).
- **Backend = a small standalone Node service (Hono)** that reuses `src/core` + `src/server` unchanged
  and wraps the existing `handleRpc`, the session check, and the `/united` proxy. Hono speaks Web
  `Request`/`Response`, which is exactly what `handleRpc` already is.
- **Frontend = the same Next.js app**, pointed at the backend with a new `NEXT_PUBLIC_API_BASE_URL`.
  (Once the `/api/*` routes are gone it is almost certainly **static-exportable** — see Phase 5.)
- **Worker = unchanged code**, reached by the backend over a **private tunnel** (Tailscale or Cloudflare
  Tunnel), so it is never exposed to the public internet.
- **Supabase = managed** (Auth + Postgres). You already use it.

---

## 3. The decisions (with recommendations)

| # | Decision | Options | Recommendation |
|---|---|---|---|
| D1 | Frontend/backend boundary | **(a)** Reverse-proxy both under one hostname (keeps same-origin, near-zero code change) · **(b)** True cross-origin API with a configurable base URL | **(b)** — it's what "connect the backend as an API to my website" means, and the repo is ready for it. Use **(a)** only if you want to ship fastest with the least change. |
| D2 | Auth across origins | **(a)** Bearer access token · **(b)** Shared parent domain + Supabase cookies (`Domain=.milepost.xyz`, `SameSite=None; Secure`) | **(a)** Bearer. Origin-independent, removes the `next/headers` coupling, no cookie/CORS-credentials fragility. Choose (b) only if you insist on cookie auth and can keep both services on one registrable domain. |
| D3 | Backend runtime | **(a)** Standalone Hono/Node service · **(b)** Deploy the Next app a second time, API-only | **(a)** — lighter, truly independent, trivial given the framework-agnostic domain. (b) is viable if you'd rather not add a build. |
| D4 | Hosting | **(a)** Your own VPS (Docker + Caddy) · **(b)** PaaS (Fly.io/Railway/Render) · **(c)** Vercel for the frontend + PaaS for the API | Any works; this plan gives concrete steps for **(a) a single small VPS** since you mentioned "a server." Swap in a PaaS later without touching the app code. |
| D5 | Worker host | Home/desktop machine (only realistic option) | A machine you control with a desktop session and residential IP; reached via **Tailscale**. |

The phases below assume **D1(b) + D2(a) + D3(a) + D4(a) + D5**. If you prefer the fast path, jump to
**Appendix A: the 1-day same-origin option**.

---

## 4. Implementation plan (phased)

Each phase is independently testable. Do them in order; you can stop after Phase 2 and still run
everything as one app (nothing breaks until you actually move the backend).

### Phase 0 — Prep (no code)

- [ ] Register a domain and decide hostnames, e.g. `app.milepost.xyz` (frontend) and
      `api.milepost.xyz` (backend).
- [ ] Create a **production Supabase project** (separate from any dev project). Note its URL, publishable
      key, secret key, pooled `POSTGRES_URL` (port 6543) and direct `POSTGRES_URL_NON_POOLING` (5432).
- [ ] Generate the two app secrets:
  - `UNITED_CREDENTIALS_KEY` — `openssl rand -base64 32`
  - `UNITED_WORKER_SECRET` — `openssl rand -hex 32` (≥24 chars required)
- [ ] Pick the worker machine (desktop session, Google Chrome installed, residential IP). Install
      **Tailscale** on both that machine and the VPS so they share a private network.
- [ ] Provision a small VPS (1–2 vCPU, 2 GB RAM is plenty for frontend+API; Node 20).

### Phase 1 — Make the API location configurable ✅ DONE

Introduced one public base-URL var and made the three client call-sites use it. **No behavior change when
it is empty** (falls back to the current relative paths), so it was safe to merge immediately.

- [x] `src/lib/env.ts` — added `API_BASE_URL` (reads `NEXT_PUBLIC_API_BASE_URL`, strips trailing slash).
- [x] `src/data/api/rpc-client.ts` — `fetch(\`${API_BASE_URL}${RPC_PATH}/${area}/${method}\`, …)`.
- [x] `src/data/api/auth-port.ts` — `fetch(\`${API_BASE_URL}${SESSION_PATH}\`, …)`.
- [x] `src/data/worker/live-search-port.ts` — `const API = \`${API_BASE_URL}/api/united\``.
- [x] `.env.example` — documented `NEXT_PUBLIC_API_BASE_URL`.
- [x] `RPC_PATH`/`SESSION_PATH` kept as the path suffixes.

**Verified:** typecheck + lint + 555 tests pass; with the var empty the three call-sites build the exact
same relative URLs as before, so the running app is unchanged.

### Phase 2 — Switch request auth to Bearer tokens

Make the browser attach the Supabase access token to every backend call, and make the backend verify a
token instead of a cookie. After this, the backend no longer needs `next/headers` and is fully portable.

- [ ] **Client:** in `src/data/api/rpc-client.ts` (and the session fetch, and the united port), get the
      current access token from the Supabase browser client and add a header:
  ```ts
  const { data } = await browserAuth().getSession();
  const token = data.session?.access_token;
  headers.Authorization = token ? `Bearer ${token}` : "";
  ```
  (Expose a tiny `authToken()` helper next to `browserAuth()` so all three call-sites share it.)
- [ ] **Server:** replace the cookie reader in `src/server/supabase.ts`. Instead of `sessionAuth()` using
      `cookies()`, add a function that takes the token off the request:
  ```ts
  export function userFromToken(token: string | null) {
    const client = createClient(serverEnv.supabaseUrl(), serverEnv.publishableKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return token ? client.auth.getUser(token) : Promise.resolve({ data: { user: null }, error: null });
  }
  ```
- [ ] **Server:** `src/server/session.ts` `signedInUser()` now takes the token (or the `Request`) and uses
      `userFromToken(...)` → `data.user?.id` → load the `profiles` row (unchanged below that).
- [ ] **Server:** thread the token through. `handleRpc(request, …)` already has the `Request`; read
      `request.headers.get("authorization")` and pass it down to `requireUser`. Same for the session and
      united handlers. `adminAuth()` (service key) is unchanged.
- [ ] Delete the now-unused cookie `sessionAuth()` and the `next/headers` import.

**Test:** still running as one Next app, sign in, confirm RPC calls and `/api/session` work using the
header (check the Network tab shows `Authorization: Bearer …`). CSRF note: with Bearer auth the old
"require application/json" check in `handle.ts:79` is still fine to keep.

### Phase 3 — Extract the standalone backend (Hono)

Add a second entry point in the same repo that reuses `src/server` and serves the same HTTP contract.

- [ ] Add deps: `hono`, `@hono/node-server`.
- [ ] Create `backend/main.ts`:
  ```ts
  import { serve } from "@hono/node-server";
  import { Hono } from "hono";
  import { cors } from "hono/cors";
  import { handleRpc, errorResponse } from "@/server/rpc/handle";
  import { sessionResponse } from "@/server/session";        // small wrapper returning Response
  import { handleUnited } from "@/server/united-proxy";       // lift logic out of the route file
  const app = new Hono();
  app.use("*", cors({
    origin: process.env.ALLOWED_ORIGIN!.split(","),
    allowHeaders: ["authorization", "content-type", "x-time-zone"],
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
  }));
  app.post("/api/rpc/:area/:method", (c) => handleRpc(c.req.raw, c.req.param("area"), c.req.param("method")));
  app.get("/api/session", (c) => sessionResponse(c.req.raw));
  app.all("/api/united/*", (c) => handleUnited(c.req.raw));
  serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 8080) });
  ```
- [ ] Move the body of `src/app/api/united/[...path]/route.ts` into a framework-agnostic
      `src/server/united-proxy.ts` (`handleUnited(request): Promise<Response>`); the route file and Hono
      both call it. It's already almost agnostic — it uses `requireUser()`/`requirePermission()` and
      `fetch` to the worker.
- [ ] Keep the three Next route files too (they can import the same functions) until the frontend is
      fully switched over — handy for local dev.
- [ ] Add a build + run: either run with `tsx backend/main.ts`, or bundle with `tsup backend/main.ts`
      (esbuild) for a small `dist/`. Add scripts: `"backend": "tsx backend/main.ts"`,
      `"backend:build": "tsup backend/main.ts --format esm --out-dir dist"`.

**Test locally:** run `npm run backend` on `:8080`, run the frontend with
`NEXT_PUBLIC_API_BASE_URL=http://localhost:8080`, sign in and exercise the app. This is the real
cross-origin path, just on localhost.

### Phase 4 — Connect the backend to the worker across the network

Today `UNITED_WORKER_URL` is overloaded (the worker's bind address **and** the backend's target). Split it:

- [ ] **Worker machine:** install Tailscale; note its Tailscale IP (e.g. `100.x.y.z`). Run the worker
      bound to that interface/port (keep `UNITED_WORKER_URL=http://127.0.0.1:4100` for the bind, or bind
      to `0.0.0.0:4100` on the tailnet only). Set `UNITED_WORKER_SECRET` to the Phase-0 value.
- [ ] **Backend:** set `UNITED_WORKER_URL=http://100.x.y.z:4100` (the worker's Tailscale address) and the
      same `UNITED_WORKER_SECRET`. The backend is the only thing that talks to the worker.
- [ ] (Optional, if you don't want a mesh VPN) use a **Cloudflare Tunnel** from the worker exposing a
      private hostname only the backend's token can use. Either way: **never expose the worker publicly.**

**Test:** from the VPS, `curl -H "authorization: Bearer $UNITED_WORKER_SECRET" http://100.x.y.z:4100/status`
returns the worker status JSON.

### Phase 5 — Build the frontend for deployment

Two options; try export first.

- [ ] **Option A — static export (preferred).** Once the `/api/*` routes are removed from the frontend
      deploy, every page is client-rendered, so `output: "export"` likely works. Add to `next.config.ts`
      and run `next build`; serve the `out/` directory from any static host/CDN or Caddy. Verify there are
      no server-only pages (the build will tell you). This is the cheapest, simplest frontend.
- [ ] **Option B — Node server.** If export complains, add `output: "standalone"` and run the produced
      `server.js` in a container (`next start`-equivalent).
- [ ] Either way, build with the production env baked in:
      `NEXT_PUBLIC_API_BASE_URL=https://api.milepost.xyz`, `NEXT_PUBLIC_SUPABASE_URL`,
      `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_DATA_SOURCE=api`,
      `NEXT_PUBLIC_LIVE_SEARCH=worker`. Remember these are **build-time** — a rebuild is needed to change them.

### Phase 6 — Provision the server and deploy

On the VPS (Ubuntu example), run the frontend and backend as containers behind **Caddy** (automatic HTTPS).

- [ ] Install Docker + Docker Compose and Caddy (or run Caddy in a container).
- [ ] **Backend Dockerfile** (`backend/Dockerfile`): Node 20 slim, copy repo, `npm ci`,
      `npm run backend:build`, `CMD ["node", "dist/main.js"]`, expose `8080`.
- [ ] **Frontend:** if static (Option A), Caddy serves `out/` directly; if Node (Option B), a second
      container running the standalone server on `3000`.
- [ ] **Caddyfile:**
  ```
  app.milepost.xyz {
      root * /srv/milepost/out      # static export, or: reverse_proxy frontend:3000
      file_server
      try_files {path} /index.html
  }
  api.milepost.xyz {
      reverse_proxy backend:8080
  }
  ```
- [ ] **DNS:** point both hostnames at the VPS IP. Caddy fetches Let's Encrypt certs automatically.
- [ ] Put all backend secrets in an env file read by Compose (never commit it): `POSTGRES_URL`,
      `POSTGRES_URL_NON_POOLING`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
      `UNITED_CREDENTIALS_KEY`, `UNITED_WORKER_SECRET`, `UNITED_WORKER_URL`, `ALLOWED_ORIGIN=https://app.milepost.xyz`.

### Phase 7 — Database, first user, smoke test

- [ ] Run migrations against the prod DB: `POSTGRES_URL_NON_POOLING=… npm run db:migrate`
      (plain Node script; forward-only; idempotent).
- [ ] Create the first owner: `npm run owner:create` (uses the Supabase admin API + inserts the profile).
- [ ] Smoke test end-to-end: load `app.milepost.xyz`, sign in, open **/manage**, confirm the admin
      screens load (airlines, pricing, team, audit). Add a United account, run a live search (worker must
      be signed in). Confirm the worker-offline / OTP / banned banners behave.

### Phase 8 — Hardening (before and shortly after launch)

- [ ] **CORS is a real control now** — `ALLOWED_ORIGIN` must list only your frontend origin(s).
- [ ] **Rate-limit** the backend (per-IP on `/api/rpc` and especially `/api/united/search`). Hono has
      middleware; or do it in Caddy.
- [ ] **Backups:** enable Supabase automated backups; know the restore path.
- [ ] **Secret hygiene:** `SUPABASE_SECRET_KEY`, `UNITED_CREDENTIALS_KEY`, `UNITED_WORKER_SECRET`,
      `POSTGRES_URL*` live only on the backend host. **If `UNITED_CREDENTIALS_KEY` ever changes, every
      stored United password becomes unreadable** — store it somewhere you won't lose it.
- [ ] **Logging/monitoring:** ship backend logs somewhere; add an uptime check on `api/session` and a
      heartbeat on the worker (`/status`).
- [ ] **Worker resilience:** run it as a login-item/service that relaunches on crash and after reboot;
      the Chrome profile dirs under `.worker-data/profiles/` hold the United sessions and must persist.

---

## 5. Environment variable matrix

| Variable | Website (build-time) | Backend API | Worker | Secret? | Notes |
|---|:--:|:--:|:--:|:--:|---|
| `NEXT_PUBLIC_API_BASE_URL` | ✅ (new) | | | no | `https://api.milepost.xyz` |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | | | no | browser sign-in |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✅ | | | no | public anon key |
| `NEXT_PUBLIC_DATA_SOURCE` | ✅ `=api` | | | no | |
| `NEXT_PUBLIC_LIVE_SEARCH` | ✅ `=worker` | | | no | |
| `POSTGRES_URL` | | ✅ | | **yes** | pooled 6543 |
| `POSTGRES_URL_NON_POOLING` | | ✅ (migrations) | | **yes** | direct 5432 |
| `SUPABASE_URL` | | ✅ | | yes-ish | |
| `SUPABASE_PUBLISHABLE_KEY` | | ✅ | | no | verify user tokens |
| `SUPABASE_SECRET_KEY` | | ✅ | | **yes** | Auth admin (team mgmt) |
| `UNITED_CREDENTIALS_KEY` | | ✅ | | **yes** | AES key; **do not lose** |
| `UNITED_WORKER_SECRET` | | ✅ | ✅ | **yes** | must match on both |
| `UNITED_WORKER_URL` | | ✅ (target) | ✅ (bind) | no | now two different values |
| `ALLOWED_ORIGIN` | | ✅ (new) | | no | CORS allowlist = frontend origin |
| `UNITED_WORKER_GAP/JITTER/IDLE/CAPTURE` | | | ✅ | no | tuning |

The worker needs **only** `UNITED_WORKER_SECRET` + `UNITED_WORKER_URL` (bind) + tuning. It never needs
Supabase or `UNITED_CREDENTIALS_KEY` — passwords are decrypted by the backend and pushed to the worker's
memory at sign-in time.

---

## 6. Risks & gotchas

- **The worker is the bottleneck for "live."** It needs real Chrome, a desktop session, and a
  residential IP; United blocks datacenter/headless. Plan for it to live on a home machine that stays on,
  behind Tailscale. If that machine reboots, the worker loses in-memory sign-ins and the website will show
  "signed out" until an admin re-signs-in (expected behavior) — the reconcile flow re-pushes saved
  credentials automatically before the next search.
- **Build-time public env.** `NEXT_PUBLIC_*` is baked into the frontend bundle. Changing the API URL or
  Supabase project means a **rebuild + redeploy** of the frontend, not just a restart.
- **Token expiry.** Supabase access tokens are short-lived; supabase-js refreshes them in the browser, so
  always read the current token right before each call (the Phase-2 helper does this).
- **CORS preflight.** The `x-time-zone` and `authorization` headers make requests "non-simple," so the
  browser sends an `OPTIONS` preflight — make sure the backend answers it (the Hono `cors()` middleware does).
- **Horizontal scaling of the backend.** The worker-reconcile uses in-process state (`reconciledInstance`)
  keyed off the worker's `x-worker-instance` header. With more than one backend instance each reconciles
  independently — harmless but redundant. Fine to run a single backend instance to start.
- **Stale extension columns.** `settings` still has `min_extension_version`, `extension_download_url`,
  `overlay_message` columns that the app no longer surfaces (the admin extension feature was removed).
  Harmless; drop them in a later migration if you want tidiness.
- **Two secrets must match exactly**: `UNITED_WORKER_SECRET` on backend and worker. A mismatch shows up as
  the worker rejecting the backend (`401`) → the site reports "worker offline."

---

## 7. Sequenced checklist (tl;dr)

1. Phase 0: domain, prod Supabase, generate `UNITED_CREDENTIALS_KEY` + `UNITED_WORKER_SECRET`, Tailscale,
   VPS.
2. Phase 1: add `NEXT_PUBLIC_API_BASE_URL`, make the 3 client call-sites use it. _(safe to merge now)_
3. Phase 2: Bearer-token auth client + server; drop `next/headers`. _(still one app; fully portable backend)_
4. Phase 3: `backend/main.ts` (Hono) reusing `src/server`; lift the united proxy into `src/server`.
5. Phase 4: worker over Tailscale; split `UNITED_WORKER_URL` bind vs target.
6. Phase 5: frontend build (`output: export` if possible, else `standalone`) with prod public env.
7. Phase 6: VPS, Docker Compose (frontend + backend), Caddy TLS, DNS.
8. Phase 7: `db:migrate`, `owner:create`, end-to-end smoke test.
9. Phase 8: CORS lockdown, rate limits, backups, secret storage, worker auto-restart, monitoring.

---

## Appendix A — The 1-day "same-origin" option (D1a)

If you want to be live fastest with the least code change and are happy for the backend to *look* same-origin:

- Deploy the **unchanged Next.js app** (add `output: "standalone"`) as the "backend" behind
  `api.milepost.xyz` — it already serves `/api/rpc`, `/api/session`, `/api/united`.
- Put **Caddy/Nginx/Cloudflare** in front at `milepost.xyz` and route `/api/*` to the backend and
  everything else to the frontend deploy. The browser sees one origin, so cookies and relative paths keep
  working — **skip Phases 1–3 entirely**, keep cookie auth.
- You still run the worker on a home box (Phase 4) and do Phases 6–8.

Trade-off: the backend isn't a clean standalone API you can point other clients at, and you ship the whole
Next app as the backend. It's the pragmatic "get live this week" path; you can do the real split (Phases
1–3) later without re-hosting.

## Appendix B — Managed-hosting variant (D4b/c)

Same app changes (Phases 1–5). Instead of one VPS: deploy the **frontend** to Vercel or Cloudflare Pages
(static export), the **backend** to Fly.io/Railway/Render (the Hono container), keep **Supabase** managed,
and the **worker** still at home on Tailscale. Set the same env vars in each platform's dashboard. No code
differences from the VPS path.
