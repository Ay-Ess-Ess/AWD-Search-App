-- ---------------------------------------------------------------------------
-- Adds KLM (Flying Blue) as an airline the live search can run.
--
-- KLM is switched ON here so it can be tested from the website. Its results
-- reader is confirmed from a real signed-in capture (see src/core/airlines/klm*),
-- but the worker's booking-form driving is not yet live-tested — until it is, a
-- KLM search fails safe (empty/timeout), never a wrong price. To take it back off
-- or adjust it, use /manage → Airlines (that records the change under your
-- account). Add a KLM points-pricing rule in /manage → Points pricing for cash
-- prices; without one, searches still show miles.
--
-- Like Air Canada (and unlike United), Flying Blue forces a member sign-in
-- before any award search and has no per-flight deep link: the worker signs in
-- on the KLM home page and drives the "Book a flight" widget. KLM and Air France
-- share one Flying Blue booking engine, so answers may come from airfranceklm.com.
--
-- The worker needs no change to serve KLM — it runs every airline and picks an
-- account by its airline code. Add a KLM / Flying Blue account in
-- /manage → Accounts, give it a saved sign-in, and searches use it.
--
-- Safe to re-run: it makes sure the row exists and is switched on.
-- ---------------------------------------------------------------------------

insert into public.airlines (code, name, enabled, site_patterns, position) values
  ('klm', 'KLM', true, array['https://www.klm.com/*'], 5)
on conflict (code) do update
  set enabled = true, site_patterns = excluded.site_patterns, name = excluded.name;

-- --- OPTIONAL: give KLM a default miles-pricing rule so cash prices show -------
-- Uncomment to add a starting rate (US dollars per Flying Blue mile — 0.013 is
-- 1.3 cents; set your own). This mirrors how United is switched on by
-- `npm run owner:create`, and attributes the change to an owner account.
--
-- do $$
-- declare
--   klm_id uuid;
--   owner_id uuid;
-- begin
--   select id into klm_id from public.airlines where code = 'klm';
--   select id into owner_id from public.profiles where role = 'owner' order by created_at limit 1;
--   if klm_id is not null and owner_id is not null
--      and not exists (select 1 from public.price_rules where airline_id = klm_id) then
--     insert into public.price_rules (
--       id, lineage_id, airline_id, match, rate_per_mile, add_taxes, rounding, currency,
--       effective_from, superseded_at, created_by, created_at
--     ) values (
--       gen_random_uuid(), gen_random_uuid(), klm_id, '{"type":"default"}'::jsonb,
--       0.013, true, 0.01, 'USD', now(), null, owner_id, now()
--     );
--     update public.airlines set enabled = true where id = klm_id;
--   end if;
-- end $$;
