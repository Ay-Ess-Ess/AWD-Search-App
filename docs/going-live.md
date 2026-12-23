# Milepost — Go-Live & Backend-Split Plan

**Goal:** take Milepost from a single Next.js app into three independently deployable services —
a **website (frontend)**, a **backend API**, and the **search worker** — plus managed **Supabase**,
so the backend is a real API your website (and, later, anything else) connects to over HTTP.

This document is written for whoever implements the deployment (you). It assumes the code as it
stands today. File references are `path:line` and clickable in the editor.

> **Status (kept up to date):** chosen path = **managed hosting** (Vercel frontend + Fly/Railway
> backend) with a **true separate API**. **Phases 1–4 — all the code — are implemented and verified:** the
> API location is configurable, auth travels as a Bearer token, the backend runs standalone as a Hono
> service (`npm run backend`), and the worker's bind address is split from the backend's target so the
> worker can live on its own machine. **Deploy configs are in the repo** — `Dockerfile`, `.dockerignore`,
> `fly.toml`, `vercel.json`. What remains (Phases 5–8) is **provisioning on your accounts**: push the
> frontend to Vercel and the backend to Fly/Railway, link the worker over Tailscale, run migrations,
> create the owner, and harden.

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

| Area        | Methods                                      | Permission(s)                                         |
| ----------- | -------------------------------------------- | ----------------------------------------------------- |
| `airlines`  | list, setEnabled                             | `workspace.use`, `airlines.manage`                    |
| `rules`     | list, create, revise, remove, undo           | `workspace.use`, `pricing.manage`                     |
| `searches`  | list, create                                 | `workspace.use`                                       |
| `options`   | list, clearAll                               | `workspace.use`, `results.manage`                     |
| `settings`  | get, update                                  | `workspace.use` (+ per-field checks)                  |
| `team`      | list, invite, setRole, remove, resetPassword | `workspace.use` … `team.manage` / `team.manage_roles` |
| `audit`     | list                                         | `audit.view`                                          |
| `dashboard` | getStats                                     | `admin.view`                                          |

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

| #   | Decision                  | Options                                                                                                                                               | Recommendation                                                                                                                                                                                                    |
| --- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Frontend/backend boundary | **(a)** Reverse-proxy both under one hostname (keeps same-origin, near-zero code change) · **(b)** True cross-origin API with a configurable base URL | **(b)** — it's what "connect the backend as an API to my website" means, and the repo is ready for it. Use **(a)** only if you want to ship fastest with the least change.                                        |
| D2  | Auth across origins       | **(a)** Bearer access token · **(b)** Shared parent domain + Supabase cookies (`Domain=.milepost.xyz`, `SameSite=None; Secure`)                       | **(a)** Bearer. Origin-independent, removes the `next/headers` coupling, no cookie/CORS-credentials fragility. Choose (b) only if you insist on cookie auth and can keep both services on one registrable domain. |
| D3  | Backend runtime           | **(a)** Standalone Hono/Node service · **(b)** Deploy the Next app a second time, API-only                                                            | **(a)** — lighter, truly independent, trivial given the framework-agnostic domain. (b) is viable if you'd rather not add a build.                                                                                 |
| D4  | Hosting                   | **(a)** Your own VPS (Docker + Caddy) · **(b)** PaaS (Fly.io/Railway/Render) · **(c)** Vercel for the frontend + PaaS for the API                     | Any works; this plan gives concrete steps for **(a) a single small VPS** since you mentioned "a server." Swap in a PaaS later without touching the app code.                                                      |
| D5  | Worker host               | Home/desktop machine (only realistic option)                                                                                                          | A machine you control with a desktop session and residential IP; reached via **Tailscale**.                                                                                                                       |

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

### Phase 2 — Switch request auth to Bearer tokens ✅ DONE

The browser now attaches the Supabase access token to every backend call, and the backend verifies the
token instead of reading a cookie. **The one `next/headers` coupling is gone — `src/server` is now
framework-agnostic.** Still runs as one app (same-origin), so nothing visible changed.

- [x] **Client:** `authToken()` helper in `src/data/api/supabase-browser.ts` (returns the current
      session's access token, null-safe). `rpc-client.ts`, `auth-port.ts` (the `/api/session` fetch) and
      `src/data/worker/live-search-port.ts` (the `/api/united` calls) each send
      `Authorization: Bearer <token>` when signed in.
- [x] **Server:** `sessionAuth()` in `src/server/supabase.ts` is now a stateless Supabase client — no
      cookies, no `@supabase/ssr` server client, no `next/headers`. `adminAuth()` (service key) unchanged.
- [x] **Server:** `src/server/session.ts` — new `bearerToken(request)` helper; `signedInUser(token)` and
      `requireUser(token)` take the token and verify it with `auth.getClaims(token)`; the profile lookup
      and invited→active promotion are unchanged.
- [x] **Server:** the token is threaded from every entry point — `handleRpc` ([handle.ts](../src/server/rpc/handle.ts)),
      `GET /api/session`, and the `/api/united` route all pass `bearerToken(request)`.

**Verified:** typecheck + lint + 555 tests + production build all pass; `grep` confirms no `next/headers`,
`createServerClient`, or `cookies()` remain under `src/server`. Token **refresh is now entirely
client-side** (supabase-js auto-refresh); the server only verifies. The CSRF `application/json` check in
`handle.ts` stays and is still correct.

### Phase 3 — Extract the standalone backend (Hono) ✅ DONE

A second entry point in the same repo now reuses `src/server` unchanged and serves the same HTTP contract
as a standalone Hono service.

- [x] Added deps `hono` + `@hono/node-server`.
- [x] Lifted the whole `/api/united` proxy into a framework-agnostic `src/server/united-proxy.ts`
      (`handleUnited(request, workerPath)`, `NextRequest`→`Request`), and added
      `src/server/session-response.ts` (`sessionResponse(request)`). The two Next route files are now thin
      wrappers that call them, so `next dev` still serves `/api/*` for local work.
- [x] `backend/main.ts` — a Hono app with `cors()` (origins from `ALLOWED_ORIGIN`, **no** credentials
      since auth is a Bearer token) routing `POST /api/rpc/:area/:method`, `GET /api/session`,
      `ALL /api/united/*` to the shared functions. `backend/load-env.ts` loads `.env.local` first (so it
      beats `@/lib/env` evaluation). A startup guard refuses to run unless `DATA_SOURCE=api`, so the worker
      proxy's auth gate is always on.
- [x] `npm run backend` runs it — `tsx backend/main.ts` with `--conditions=react-server`, which makes the
      `server-only` guard in `src/server` a harmless no-op outside Next (it throws in plain Node otherwise).

**Verified end-to-end:** typecheck + lint + 555 tests + Next build all pass. Booted `npm run backend` and
confirmed: `GET /api/session` → `{"data":null}`; CORS preflight returns
`access-control-allow-headers: authorization,content-type,x-time-zone`; `/api/rpc/*` and `/api/united/*`
reject tokenless calls with `401`. First real proof the split works.

> **Deploy note (Phase 5/6):** `tsx` is a devDependency, so the production image either keeps `tsx` as a
> runtime dep or bundles `backend/main.ts` (esbuild/tsup — alias `server-only` to an empty module and
> resolve the `@/` paths). The Fly/Railway start command is `npm run backend` (or `node dist/main.js`),
> with `ALLOWED_ORIGIN` set to the website's URL and `NEXT_PUBLIC_DATA_SOURCE=api` in the backend env.

**Your next local test:** run `npm run backend`, then run the frontend with
`NEXT_PUBLIC_API_BASE_URL=http://localhost:8080` against a real Supabase `.env.local`, sign in and
exercise the app — the first true cross-origin run.

### Phase 4 — Connect the backend to the worker across the network ✅ DONE (code)

`UNITED_WORKER_URL` was overloaded (the worker's bind address **and** the backend's target). Now split:

- ✅ The worker binds to **`UNITED_WORKER_BIND`** (`worker/config.ts`), which falls back to
  `UNITED_WORKER_URL`, then to `http://127.0.0.1:4100`. One machine still works with a single value.
- ✅ The backend dials **`UNITED_WORKER_URL`** (`src/server/united-proxy.ts` → `workerBase()`) — unchanged,
  but now unambiguously "the address of the worker."

**Remaining (manual, on your machines):**

- [ ] **Worker machine:** install [Tailscale](https://tailscale.com); note its tailnet IP (`100.x.y.z`).
      In the worker's `.env.local` set `UNITED_WORKER_BIND=http://0.0.0.0:4100` (listen on the tailnet) and
      the shared `UNITED_WORKER_SECRET`. Run `npm run worker`.
- [ ] **Backend (Fly/Railway):** set `UNITED_WORKER_URL=http://100.x.y.z:4100` (the worker's tailnet IP)
      and the same `UNITED_WORKER_SECRET`, and put the backend host on the same tailnet (Fly supports
      Tailscale/WireGuard; Railway via a Tailscale sidecar or subnet router). The backend is the only thing
      that talks to the worker.
- [ ] (Alternative to a mesh VPN) a **Cloudflare Tunnel** from the worker, reachable only with the token.
      Either way: **never expose the worker publicly.**

**Test:** from the backend host, `curl -H "authorization: Bearer $UNITED_WORKER_SECRET" http://100.x.y.z:4100/status`
returns the worker status JSON.

### Phase 5 — Deploy the frontend (Vercel)

The frontend is the Next.js app as-is; Vercel builds and hosts it natively. `vercel.json` (committed) pins
the framework and adds baseline security headers.

- [ ] Import the repo in Vercel (or `vercel` CLI). Framework auto-detects as Next.js — no build command needed.
- [ ] Set these **build-time** env vars (Project → Settings → Environment Variables), then deploy: - `NEXT_PUBLIC_API_BASE_URL` = your backend URL, e.g. `https://milepost-api.fly.dev` - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` - `NEXT_PUBLIC_DATA_SOURCE=api`, `NEXT_PUBLIC_LIVE_SEARCH=worker`

      These are **baked into the bundle** — changing any of them needs a **redeploy**, not just a restart.

- [ ] The app's own `/api/*` routes still deploy to Vercel but go unused (the browser calls
      `NEXT_PUBLIC_API_BASE_URL` instead). Harmless. To drop them later for a pure-static frontend, delete
      `src/app/api/**` and add `output: "export"` to `next.config.ts`; the `out/` directory then serves
      from any static host/CDN.

### Phase 6 — Deploy the backend (Fly.io or Railway)

The backend ships as a container (`Dockerfile`, committed), runnable on either platform. **No local Docker
is required** — both build remotely. It runs the TypeScript directly via `tsx` (no build step), exactly as
`npm run backend` does, under `--conditions=react-server` so the `server-only` guard is a no-op outside Next.

**Fly.io** (uses the committed `fly.toml`):

- [ ] `fly launch --no-deploy` — reuses `fly.toml` + `Dockerfile`; set your app name and region.
- [ ] Set the backend secrets (never in the repo), then `fly deploy`. The health check hits `/api/session`
      (which returns `{"data":null}` without a token):

```
fly secrets set POSTGRES_URL=… POSTGRES_URL_NON_POOLING=… SUPABASE_URL=… \
  SUPABASE_SECRET_KEY=… NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=… \
  UNITED_CREDENTIALS_KEY=… UNITED_WORKER_SECRET=… \
  UNITED_WORKER_URL=http://100.x.y.z:4100 ALLOWED_ORIGIN=https://<your-vercel-domain>
```

**Railway** (same `Dockerfile`, auto-detected):

- [ ] New service from the repo; Railway builds the `Dockerfile` and injects `PORT` (the backend reads it).
- [ ] Add the same variables as above in the service's **Variables** tab, **plus `NEXT_PUBLIC_DATA_SOURCE=api`**
      (Fly sets this in `fly.toml`; Railway needs it explicitly, or the backend refuses to start).

The backend **refuses to start** unless `NEXT_PUBLIC_DATA_SOURCE=api` (or `NEXT_PUBLIC_SUPABASE_URL` is
set), and CORS allows only `ALLOWED_ORIGIN` (comma-separated for several). Leaving `ALLOWED_ORIGIN` unset
falls back to `*`, which is for local dev only — **set it in production.**

> **Prefer a single VPS instead?** The same `Dockerfile` runs behind Caddy or Nginx: reverse-proxy
> `api.yourdomain` → the backend container on `8080`, and either serve the frontend's static `out/` or
> reverse-proxy a `next start` container. Point DNS at the VPS; Caddy gets Let's Encrypt certs automatically.

### Phase 7 — Database, first user, smoke test

- [ ] Run migrations against the prod DB: `POSTGRES_URL_NON_POOLING=… npm run db:migrate`
      (plain Node script; forward-only; idempotent).
- [ ] Create the first owner: `npm run owner:create` (uses the Supabase admin API + inserts the profile).
- [ ] Smoke test end-to-end: load `app.milepost.xyz`, sign in, open **/manage**, confirm the admin
      screens load (airlines, pricing, team, audit). Add a United account, run a live search (worker must
      be signed in). Confirm the worker-offline / OTP / banned banners behave.

### Phase 8 — Hardening (before and shortly after launch)

- [ ] **CORS is a real control now** — `ALLOWED_ORIGIN` must list only your frontend origin(s).
- ✅ **Rate-limiting** is built in (`backend/rate-limit.ts`): per-IP fixed-window caps, wired after CORS
  and before the routes. `/api/united/search` (hits real Chrome) gets its own tighter bucket; everything
  else shares the `api` bucket. Defaults are generous (`RATE_LIMIT_SEARCH_PER_MIN=120`,
  `RATE_LIMIT_RPC_PER_MIN=300`; `0` disables). In-memory, so it caps **per backend instance** — run one
  to start, or put a shared limiter (Redis / the proxy) in front when scaling out.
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

| Variable                                | Website (build-time) |   Backend API   |       Worker       | Secret? | Notes                                                       |
| --------------------------------------- | :------------------: | :-------------: | :----------------: | :-----: | ----------------------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL`              |       ✅ (new)       |                 |                    |   no    | `https://api.milepost.xyz`                                  |
| `NEXT_PUBLIC_SUPABASE_URL`              |          ✅          |                 |                    |   no    | browser sign-in                                             |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`  |          ✅          |                 |                    |   no    | public anon key                                             |
| `NEXT_PUBLIC_DATA_SOURCE`               |      ✅ `=api`       |                 |                    |   no    |                                                             |
| `NEXT_PUBLIC_LIVE_SEARCH`               |     ✅ `=worker`     |                 |                    |   no    |                                                             |
| `POSTGRES_URL`                          |                      |       ✅        |                    | **yes** | pooled 6543                                                 |
| `POSTGRES_URL_NON_POOLING`              |                      | ✅ (migrations) |                    | **yes** | direct 5432                                                 |
| `SUPABASE_URL`                          |                      |       ✅        |                    | yes-ish |                                                             |
| `SUPABASE_PUBLISHABLE_KEY`              |                      |       ✅        |                    |   no    | verify user tokens                                          |
| `SUPABASE_SECRET_KEY`                   |                      |       ✅        |                    | **yes** | Auth admin (team mgmt)                                      |
| `UNITED_CREDENTIALS_KEY`                |                      |       ✅        |                    | **yes** | AES key; **do not lose**                                    |
| `UNITED_WORKER_SECRET`                  |                      |       ✅        |         ✅         | **yes** | must match on both                                          |
| `UNITED_WORKER_URL`                     |                      |   ✅ (target)   | ✅ (fallback bind) |   no    | backend: the worker address to dial                         |
| `UNITED_WORKER_BIND`                    |                      |                 |         ✅         |   no    | worker: where it listens (`http://0.0.0.0:4100` for remote) |
| `ALLOWED_ORIGIN`                        |                      |    ✅ (new)     |                    |   no    | CORS allowlist = frontend origin                            |
| `RATE_LIMIT_RPC_PER_MIN`                |                      |       ✅        |                    |   no    | per-IP cap/min (default 300; 0 = off)                       |
| `RATE_LIMIT_SEARCH_PER_MIN`             |                      |       ✅        |                    |   no    | per-IP search cap/min (default 120; 0 = off)                |
| `UNITED_WORKER_GAP/JITTER/IDLE/CAPTURE` |                      |                 |         ✅         |   no    | tuning                                                      |

The worker needs **only** `UNITED_WORKER_SECRET` + `UNITED_WORKER_BIND` (or `UNITED_WORKER_URL` as the
bind) + tuning. It never needs Supabase or `UNITED_CREDENTIALS_KEY` — passwords are decrypted by the
backend and pushed to the worker's memory at sign-in time.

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

1. Phase 0 _(manual)_: domain, prod Supabase, generate `UNITED_CREDENTIALS_KEY` + `UNITED_WORKER_SECRET`, Tailscale.
2. ✅ Phase 1: `NEXT_PUBLIC_API_BASE_URL` + the 3 client call-sites use it.
3. ✅ Phase 2: Bearer-token auth client + server; dropped `next/headers`.
4. ✅ Phase 3: `backend/main.ts` (Hono) reusing `src/server`; united proxy lifted into `src/server`.
5. ✅ Phase 4 (code): `UNITED_WORKER_BIND` split from the backend's `UNITED_WORKER_URL`. _(manual: Tailscale between backend + worker.)_
6. Phase 5 _(manual)_: push the frontend to **Vercel** with the prod `NEXT_PUBLIC_*` env.
7. Phase 6 _(manual)_: deploy the backend container to **Fly/Railway** (`Dockerfile` / `fly.toml`); set secrets + `ALLOWED_ORIGIN`.
8. Phase 7 _(manual)_: `db:migrate`, `owner:create`, end-to-end smoke test.
9. Phase 8 _(manual)_: CORS lockdown, rate limits, backups, secret storage, worker auto-restart, monitoring.

---

## Appendix A — The 1-day "same-origin" option (D1a)

If you want to be live fastest with the least code change and are happy for the backend to _look_ same-origin:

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
