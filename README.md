# Milepost

A private tool for a small team to **view** airline award flights (flights priced in miles) and see
what each option is worth in cash at the team's own price per mile. Nothing in it books or sells a
ticket.

The **website** (search page and admin panel) keeps its data in **Supabase** (Postgres database
and sign-in). Without Supabase settings it runs on **demo data stored in the browser** instead, so
it can be tried without any account. The browser extension is a later step.

## Run it

Requirements: Node.js 20.9 or newer (22 or 24 recommended; Node 20 is past its end of life).

```bash
npm install
npm run dev          # http://localhost:3000
```

| Address                               | What it is                                          |
| ------------------------------------- | --------------------------------------------------- |
| http://localhost:3000/                | Search page, with your own recent searches          |
| http://localhost:3000/manage          | Admin panel (opened by its address, not from a tab) |
| http://localhost:3000/manage/accounts | The United accounts the live search uses            |

On the database, people sign in with email and password; the account menu (top right) changes
the password and signs out. On demo data the site opens as the demo owner, and the yellow **Demo
data** button lets you view the product as another person, pretend the extension is in another
state, and reset the data.

| Command                | What it does                                                  |
| ---------------------- | ------------------------------------------------------------- |
| `npm run dev`          | Development server                                            |
| `npm run worker`       | United search worker (live search; see below)                 |
| `npm run db:migrate`   | Creates or updates the database tables (see "The database")   |
| `npm run owner:create` | Creates the first owner account (see "The database")          |
| `npm run build`        | Production build (also the real test that every page renders) |
| `npm run start`        | Serve the production build                                    |
| `npm run check`        | Lint + type check + unit tests                                |
| `npm run test`         | Unit tests (pricing, rules, search history, demo data source) |
| `npm run e2e`          | End-to-end tests in a real browser (builds its own demo copy) |
| `npm run format`       | Format every file with Prettier                               |

**Do not run `npm audit fix --force`.** It "fixes" warnings by installing an old, incompatible
version of the lint package, which breaks `npm run lint`. If `npm audit` reports something, pin the
patched version of that one package under `overrides` in `package.json` instead (there is already
one entry there, for a package used only by the linter).

## The database

Supabase holds everything: the team, airlines, pricing rules, searches, settings and the audit
log. The browser never reads the tables itself. It signs in with Supabase Auth, and every read and
change goes through the website's own API (`/api/rpc/...`, code in `src/server`), which checks
who is asking and what their role allows with the same rules as the demo data source. The tables
refuse the browser's public key outright (row level security on, no access rules).

Settings (all set by Vercel's Supabase integration; locally copy them into `.env.local`, see
`.env.example`): `POSTGRES_URL` (the website's queries), `POSTGRES_URL_NON_POOLING` (creating
tables), `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (adding and removing team accounts, server only),
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (signing in from the
browser). When `NEXT_PUBLIC_SUPABASE_URL` is set, the site uses the database; set
`NEXT_PUBLIC_DATA_SOURCE=mock` to use demo data anyway.

Set it up once:

1. `npm run db:migrate` creates the tables (`supabase/migrations`). Run it again after pulling a
   new migration; files that already ran are skipped.
2. `npm run owner:create -- --email you@company.com --name "Your Name"` creates the first owner
   and prints a starting password. It also gives United its default pricing rule (0.016 per mile)
   and switches United on; change the rate in /manage → Points pricing. Run it again with the
   email of somebody on the team to give them a new starting password (e.g. a locked-out owner).
3. Sign in, then choose your own password in the account menu.
4. Add the team in /manage → Team. There is no email sending: each new person gets a starting
   password, shown once, that you pass on. "Reset password" works the same way.
5. In Supabase → Authentication → Sign In / Providers, switch **off** "Allow new users to sign
   up". Accounts are only ever made from /manage → Team; a stranger who signs up on their own has
   no place on the team and sees nothing, but there is no reason to let them create an account.

## Live United search

Members only use the website: "Search United" runs United's own award search on **our search
computer** and shows every flight with its miles, taxes and our cash price under the form. No
extension and no United account are needed on the member's side.

How it works: `npm run worker` starts a small program next to the website. It keeps the team's
United accounts signed in, each in its own Chrome profile under `.worker-data/`, and runs each
search in a real Chrome window: one flight at a time, with the account that searched longest ago.
The website reaches it through `/api/united/...`.

Set it up once:

1. Copy `.env.example` to `.env.local` (the one file with all local settings), set
   `NEXT_PUBLIC_LIVE_SEARCH=worker` and give `UNITED_WORKER_SECRET` a long random value. The
   end-to-end tests always build their own copy with demo results.
2. Run `npm run worker` next to `npm run dev`.
3. In **/manage/accounts**, add each United account with its MileagePlus number (or email) and
   password. The password is stored encrypted on the search computer only and is never sent back
   to the browser. The worker signs in by itself. If United sends a verification code, the
   account shows a box for it.

When United bans an account (it says the account is locked, or shows a robot check), the account
turns red, the dashboard shows an alert, and the worker stops using it; the other accounts keep
searching. When United refuses the computer itself, the admin panel says so; searches keep trying. The worker
does nothing to hide that it is automated.

Not confirmed yet, because no real sign-in and no real search have run: how United's sign-in form
answers (see `worker/united/sign-in-form.ts`) and the format of its flight data. The results
reader (`worker/united/read-flights.ts`) is written from the first real answer, which the worker
saves under `.worker-data/captures` when `UNITED_WORKER_CAPTURE=1`. Until then every real
search reports "results could not be read".

On the database, the `/api/united` routes need a signed-in team member (searching) or an admin
(the accounts). On demo data there is no real sign-in, so keep a demo website on this computer.
A website on Vercel cannot reach a worker on this computer: live search there reports that the
search computer is not running.

## How the product works

1. A team member enters a trip on the **Search** page (one way, round trip, or multi-city with up
   to five flights; each flight has its own airports, date and cabin) and clicks **Search
   United**. Each flight is searched live on United (see above) and the results appear under the
   form, with a card per flight for a trip with several flights. A quiet link still opens
   United's own site in a new tab, with a card per further flight under the form.
2. Airlines without live search open their own award search in a new tab; (later) the **browser
   extension** reads the options on that page and shows our cash price beside each miles price.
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
    award-search.ts  Live search: the airline accounts and search answers shared with the worker.
    trips.ts         Trip rules: flights per trip type, the return flight, one search per flight.
    pricing/         Cash price calculation, rule choice, rule versions and undo.
    airlines/        One file per airline: how to open its award search (later: how to read it).
    airports/        Airport list and search for the From / To fields.
    format/          Money, miles, dates and "12 min. ago".
    validation.ts    Input checks shared by the forms and the API.
    permissions.ts   What each role may do.
  data/
    ports.ts         The contract for all data access. Screens depend on this, nothing else.
    api/             The real implementation: Supabase sign-in and the website's API.
    mock/            Demo implementation: lives in the browser, saved to localStorage.
    worker/          Live search through the United search worker (via /api/united).
    hooks.ts         React hooks the screens use to read and change data.
    index.ts         The one place that picks the implementation.
  components/ui/   Design-system components (button, table, dialog ...). No business logic.
  features/        The screens, one folder per area (search, admin/..., auth, shell).
  i18n/            Every piece of user-facing text, ready to translate.
  lib/             Small helpers (routes, theme, environment, current time).
  server/          The API behind src/data/api: database, sign-in check, one file per area.
  app/             Routes only: each page sets a title and renders one screen.
                     (app)/ is the search page at "/", (manage)/ the admin panel at "/manage",
                     api/ the API routes.
supabase/          Database migrations (the tables and the data a new team starts with).
worker/            The United search worker (`npm run worker`): accounts, sign-in, searches.
e2e/               End-to-end tests.
scripts/           Maintenance scripts (database, first owner, airport data, command queue).
```

Imports only go downwards in this list: `app` → `features` → `components` / `data` → `core`.
`server` is used only by `app/api` and the scripts, and never by the browser.

## Changing data access

Everything the screens know about data is the `DataSource` interface in `src/data/ports.ts`. It
has two implementations: `src/data/api` (the database, through `src/server`) and `src/data/mock`
(demo data). A new method goes into all three places: the contract, the server (one entry in
`src/server/rpc`, with its permission and argument check; the types refuse a mismatch) and the
demo data source. The unit tests of `src/data/mock` describe the behaviour the server matches
(permissions, audit entries, rule versions).

The permission checks in the screens only decide what is shown; the server checks every request.

## Adding an airline

1. Add `src/core/airlines/<code>.ts` with `buildSearchUrl` (see `united.ts`) and list it in
   `src/core/airlines/index.ts`.
2. Add the airline row (same `code`): in a new file in `supabase/migrations` and in the demo seed.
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

Import the repository in Vercel and connect Supabase through Vercel's Supabase integration; it
sets every database setting, so nothing else is needed. Run `npm run db:migrate` and
`npm run owner:create` once from your computer (see "The database"). Without Supabase the
deployment runs on demo data.

## Good to know

- The site is not affiliated with any airline. It shows airline names as plain text and no logos.
- Airlines' website terms restrict copying their content. Keep the tool private to the team.
