<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Milepost project rules

Read `README.md` first: it explains the product and how the folders fit together.

**Layers (imports only go downwards)**

1. `src/core` — domain types and pure logic (pricing, rules, board, validation). No React, no Next.js, no browser or server APIs, never reads the clock (functions take `now: Date`). The browser extension and the API will import it unchanged. ESLint enforces this.
2. `src/data` — `ports.ts` is the contract for all data access; `mock/` implements it in the browser; `hooks.ts` wraps it in TanStack Query hooks. The future backend adds a second implementation; nothing above this layer changes.
3. `src/components/ui` — the design-system components. No business logic, no data access.
4. `src/features/<area>` — screens. They use `src/data/hooks.ts` and `src/core`, never `getDataSource()` or `src/data/mock` directly (the two demo-only files in `features/auth` and `features/shell` are the exception).
5. `src/app` — routes only. Each `page.tsx` is a thin Server Component that sets the title and renders one client screen inside `<Suspense>`.

**Rules that keep the build green on Next.js 16.4 (Cache Components)**

- Client Components are also rendered on the server at build time. Never touch `window`, `localStorage`, `Date.now()`, `new Date()`, `Math.random()` or `crypto.randomUUID()` during render. Screens are the exception: each `page.tsx` wraps its screen in `<Suspense>` + `SessionGate`, which makes it browser-only. The frames (`AppShell`, `ManageShell`) render on the server, so never call `browser()` in a layout or shell (Next.js then cannot check the page for an instant loading state); put session-dependent parts of a frame in `<Suspense>` + `SignedInOnly`. Use `useNow()` from `src/lib/use-now.ts` for the current time.
- Pages stay hidden, not unmounted, when you navigate away (up to three). Effects must clean up; close transient UI (dialogs, drawers) explicitly; sign-out does a full page load.
- `useSearchParams()` needs a `<Suspense>` boundary above it. `next dev` hides that mistake; `next build` fails.
- Do not export `dynamic`, `revalidate`, `runtime` or `fetchCache` from routes. Do not add a PostCSS config (Tailwind runs through the Turbopack loader in `next.config.ts`).
- A passing dev server proves little here. Before calling work done run `npm run check` and `npm run build`.

**Conventions**

- All user-facing text lives in `src/i18n/messages/en/*.ts` and is read with `useT()`. No hard-coded strings in components or in `src/core`.
- Styling uses only the semantic tokens from `src/app/globals.css` (`bg-surface`, `text-fg-muted`, `border-border`, `bg-accent` ...). The default Tailwind palette is switched off. No hex colours in components.
- Internal links use `ROUTES` from `src/lib/routes.ts`. Typed routes are on.
- Saved options store miles and taxes, never a cash price. Cash is calculated when shown (`src/core/pricing`).
- No airline logos or brand colours; airline names are plain text.
- Permission checks in the UI (`useCan`) only show or hide controls. The data source checks every request itself, and the API must do the same.
- TypeScript strict, no `any`, named exports, small files with a short header comment that says what the file is for.
- This machine has 8 GB of RAM. Wrap heavy commands so they queue instead of running side by side: `node scripts/run-locked.mjs npx tsc --noEmit`. Never start a second dev server.
