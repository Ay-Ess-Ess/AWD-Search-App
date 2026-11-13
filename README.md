# Milepost

A private tool for a small team to **view** airline award flights (flights priced in miles) and see
what each option is worth in cash at the team's own price per mile. Nothing in it books or sells a
ticket.

This repository currently contains the **website** (search page and admin panel) running on
**demo data stored in the browser**. The backend (Supabase, Upstash) and the browser
extension are the next steps; the code is laid out so they plug in without rewriting the screens.

## Run it

Requirements: Node.js 20.9 or newer (22 or 24 recommended; Node 20 is past its end of life).

```bash
npm install
npm run dev          # http://localhost:3000
```

| Address                      | What it is                                          |
| ---------------------------- | --------------------------------------------------- |
| http://localhost:3000/       | Search page, with your own recent searches          |
| http://localhost:3000/manage | Admin panel (opened by its address, not from a tab) |

There is no sign-in page for now: the site opens as the demo owner. The yellow **Demo data**
button in the top bar lets you view the product as another person, pretend the extension is in
another state, and reset the data.

| Command          | What it does                                                  |
| ---------------- | ------------------------------------------------------------- |
| `npm run dev`    | Development server                                            |
| `npm run build`  | Production build (also the real test that every page renders) |
| `npm run start`  | Serve the production build                                    |
| `npm run check`  | Lint + type check + unit tests                                |
| `npm run test`   | Unit tests (pricing, rules, search history, demo data source) |
| `npm run e2e`    | End-to-end tests in a real browser (needs a production build) |
| `npm run format` | Format every file with Prettier                               |

**Do not run `npm audit fix --force`.** It "fixes" warnings by installing an old, incompatible
version of the lint package, which breaks `npm run lint`. If `npm audit` reports something, pin the
patched version of that one package under `overrides` in `package.json` instead (there is already
one entry there, for a package used only by the linter).

## How the product works

1. A team member enters a route, date, cabin and passengers on the **Search** page and clicks an
   airline. The airline's own award search opens in a new tab with those values filled in.
2. (Later) the **browser extension** reads the options on that page and shows our cash price
   beside each miles price.
3. Each person sees **their own recent searches** under the search form.
4. In the **admin panel** (`/manage`) an owner or admin sees the **search history** of the whole
   team (filter by person, airline, route and day), switches airlines on and off and sets the
   price per mile.

The cash price is `round(passengers × (miles × rate + taxes))`. The rate comes from the most
specific pricing rule: an award-label match, then a cabin match, then the airline default.

## Folder map

```
src/
  core/            The rules of the product. Plain TypeScript, no React, no Next.js.
    types.ts         The data model (airlines, rules, searches, options, users, settings, audit).
    pricing/         Cash price calculation, rule choice, rule versions and undo.
    airlines/        One file per airline: how to open its award search (later: how to read it).
    airports/        Airport list and search for the From / To fields.
    format/          Money, miles, dates and "12 min. ago".
    validation.ts    Input checks shared by the forms (and later the API).
    permissions.ts   What each role may do.
  data/
    ports.ts         The contract for all data access. Screens depend on this, nothing else.
    mock/            Demo implementation: lives in the browser, saved to localStorage.
    hooks.ts         React hooks the screens use to read and change data.
    index.ts         The one place that picks the implementation.
  components/ui/   Design-system components (button, table, dialog ...). No business logic.
  features/        The screens, one folder per area (search, admin/..., auth, shell).
  i18n/            Every piece of user-facing text, ready to translate.
  lib/             Small helpers (routes, theme, environment, current time).
  app/             Routes only: each page sets a title and renders one screen.
                     (app)/ is the search page at "/", (manage)/ the admin panel at "/manage".
e2e/               End-to-end tests.
scripts/           Maintenance scripts (airport data, command queue).
```

Imports only go downwards in this list: `app` → `features` → `components` / `data` → `core`.

## Where the backend plugs in

Everything the screens know about data is the `DataSource` interface in `src/data/ports.ts`.
To connect the real backend:

1. **Database** — create the tables that mirror `src/core/types.ts` in Supabase, with row level
   security.
2. **API** — add Route Handlers under `src/app/api/...`. Each one checks the session and the role
   (with `can()` from `src/core/permissions.ts`), validates input with `src/core/validation.ts`,
   and reuses `src/core/pricing/rule-versions.ts` for rule changes. Admin changes write an audit
   row, exactly as the demo data source does today.
3. **Client** — write a second implementation of `DataSource` (for example `src/data/api/`) that
   calls those routes, add `"api"` to `DATA_SOURCES` in `src/lib/env.ts`, return it from
   `src/data/index.ts`, and set `NEXT_PUBLIC_DATA_SOURCE=api`.
4. **Sign-in** — there is no sign-in page for now (the demo starts as the owner through
   `DemoPort.startSession`). Add a sign-in page, replace the body of `AuthProvider`
   (`src/features/auth/auth-provider.tsx`) with Supabase Auth and add `src/proxy.ts` for the
   optimistic redirect. Remove the demo-only files (`features/shell/demo-controls.tsx`,
   `src/data/mock`).

No screen has to change for any of this. The unit tests of `src/data/mock` describe the behaviour
the API has to match (permissions, audit entries, rule versions).

**Important:** the permission checks in the screens only decide what is shown. Until the API
exists, the site holds demo data only and must not be treated as protected.

## Adding an airline

1. Add `src/core/airlines/<code>.ts` with `buildSearchUrl` (see `united.ts`) and list it in
   `src/core/airlines/index.ts`.
2. Add the airline row (same `code`) to the data: in the demo seed today, in the database later.
3. Give it a default pricing rule in /manage → Points pricing, then switch it on in /manage →
   Airlines.

Link formats must come from a real search on the airline's site, never from a guess.

## The design

The look follows the Claude Design project in `design/` (`Milepost v2.dc.html` for the search
page, `Milepost Admin.dc.html` for the admin panel). Open those files in a browser to compare.
Lint and Prettier skip that folder.

## Changing the look

All colours, sizes and radii are tokens in `src/app/globals.css` (light and dark), taken from the
design. Components use only those tokens, so restyling the product means editing that one file and, where a layout
differs, the component in `src/components/ui`.

## Deploying to Vercel

Import the repository in Vercel and deploy; no settings are needed for the demo. See
`.env.example` for the variables the backend will need later.

## Good to know

- The site is not affiliated with any airline. It shows airline names as plain text and no logos.
- Airlines' website terms restrict copying their content. Keep the tool private to the team.
