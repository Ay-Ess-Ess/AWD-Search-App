-- Milepost: the tables behind src/core/types.ts, and the data a new team starts with.
--
-- Security model: the browser NEVER reads or writes these tables itself.
-- Every request goes through the website's server (src/app/api/rpc), which
-- connects with POSTGRES_URL, checks who is signed in (Supabase Auth) and what
-- their role allows (can() in src/core/permissions.ts). So every table has row
-- level security switched on with no policies, and the browser roles have no
-- privileges at all: even with the public (publishable) key nobody can read a
-- row through Supabase's Data API.
--
-- Applied by `npm run db:migrate` (scripts/db-migrate.mjs), once.

-- ---------------------------------------------------------------------------
-- People. One profile per Supabase Auth user; the password lives in Auth.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text not null,
  role text not null check (role in ('owner', 'admin', 'member')),
  -- "invited" until the person signs in for the first time.
  status text not null default 'invited' check (status in ('active', 'invited')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Airlines the team can search. No logos or brand colours: names are plain text.
-- ---------------------------------------------------------------------------
create table public.airlines (
  id uuid primary key default gen_random_uuid(),
  -- Links the row to its code in src/core/airlines, e.g. "united".
  code text not null unique,
  name text not null,
  enabled boolean not null default false,
  site_patterns text[] not null default '{}',
  connector_min_version text not null default '1.0.0',
  last_ok_at timestamptz,
  last_error_at timestamptz,
  -- The order of the list in the admin panel.
  position integer not null default 0
);

-- ---------------------------------------------------------------------------
-- Pricing rules. Versions are never edited: a change adds a version and
-- closes the previous one (src/core/pricing/rule-versions.ts).
-- People ids below (created_by, user_id …) have no foreign key on purpose:
-- history stays readable after a person leaves the team.
-- ---------------------------------------------------------------------------
create table public.price_rules (
  id uuid primary key,
  -- Shared by every version of the same rule.
  lineage_id uuid not null,
  airline_id uuid not null references public.airlines (id) on delete cascade,
  -- {"type":"default"} | {"type":"cabin","cabin":"business"} | {"type":"label","labels":["Saver"]}
  match jsonb not null,
  rate_per_mile double precision not null check (rate_per_mile >= 0),
  add_taxes boolean not null,
  rounding double precision not null,
  currency text not null,
  effective_from timestamptz not null,
  superseded_at timestamptz,
  created_by uuid not null,
  created_at timestamptz not null
);
create index price_rules_lineage on public.price_rules (lineage_id);

-- ---------------------------------------------------------------------------
-- Searches: who opened which trip on which airline.
-- ---------------------------------------------------------------------------
create table public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  airline_id uuid not null references public.airlines (id) on delete cascade,
  trip_type text not null check (trip_type in ('one_way', 'round_trip', 'multi_city')),
  -- [{"origin":"EWR","destination":"LHR","date":"2026-12-10","cabin":"business"}, …]
  legs jsonb not null check (jsonb_typeof(legs) = 'array'),
  passengers integer not null check (passengers between 1 and 9),
  created_at timestamptz not null default now()
);
create index searches_newest on public.searches (created_at desc);
create index searches_by_user on public.searches (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Award options read from an airline page (by the browser extension, later).
-- Miles and taxes only: cash prices are calculated when shown.
-- ---------------------------------------------------------------------------
create table public.saved_options (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.searches (id) on delete cascade,
  airline_id uuid not null references public.airlines (id) on delete cascade,
  seen_at timestamptz not null,
  seen_by uuid not null,
  origin text not null,
  destination text not null,
  -- Wall-clock times at the airports, without a time zone: "2026-12-01T18:05".
  departs_at text not null,
  arrives_at text not null,
  stops integer not null,
  stop_airports text[] not null default '{}',
  flight_numbers text[] not null default '{}',
  operating_airlines text[] not null default '{}',
  cabin text not null,
  award_label text,
  miles integer not null,
  taxes double precision not null,
  taxes_currency text not null,
  seats_left integer
);
create index saved_options_seen on public.saved_options (seen_at);

-- ---------------------------------------------------------------------------
-- Workspace settings: exactly one row.
-- ---------------------------------------------------------------------------
create table public.settings (
  id boolean primary key default true check (id),
  save_options boolean not null,
  retention_days integer not null check (retention_days between 1 and 365),
  banner_text text not null,
  disclaimer_text text not null,
  min_extension_version text not null,
  extension_download_url text not null,
  overlay_message text not null
);

-- ---------------------------------------------------------------------------
-- Audit log: who changed what, from which value to which.
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  action text not null,
  target text not null,
  old_value text,
  new_value text,
  created_at timestamptz not null default now()
);
create index audit_log_newest on public.audit_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Lock every table away from the browser (see the top of this file).
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.airlines enable row level security;
alter table public.price_rules enable row level security;
alter table public.searches enable row level security;
alter table public.saved_options enable row level security;
alter table public.settings enable row level security;
alter table public.audit_log enable row level security;

revoke all on
  public.profiles, public.airlines, public.price_rules, public.searches,
  public.saved_options, public.settings, public.audit_log
from anon, authenticated;

-- ---------------------------------------------------------------------------
-- What a new team starts with. United is the only airline with a connector
-- (src/core/airlines); it is switched on once it has a default pricing rule,
-- which `npm run owner:create` adds. Change the rate in /manage → Points pricing.
-- ---------------------------------------------------------------------------
insert into public.airlines (code, name, enabled, site_patterns, position) values
  ('united', 'United', false, array['https://www.united.com/*/fsr/choose-flights*'], 1),
  ('american', 'American', false, '{}', 2),
  ('aircanada', 'Air Canada', false, '{}', 3);

insert into public.settings (
  save_options, retention_days, banner_text, disclaimer_text,
  min_extension_version, extension_download_url, overlay_message
) values (
  true, 30, '',
  'Milepost is a private viewing tool. It is not affiliated with any airline and does not book tickets.',
  '1.0.0', '', ''
);
