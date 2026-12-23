-- ---------------------------------------------------------------------------
-- Adds Qatar Airways (Privilege Club) as an airline the live search can run.
--
-- ⚠️ The Qatar connector is SPECULATIVE until a real award search is captured
-- and it is confirmed (see src/core/airlines/qatar*.ts and worker/qatar/*), so
-- this inserts the airline SWITCHED OFF. Switch it on the normal way once you
-- are ready: in /manage → Points pricing add a rule for Qatar, then turn it on
-- in /manage → Airlines (that records the change under your own account). The
-- OPTIONAL block at the bottom does the same in SQL if you prefer.
--
-- The worker needs no change to serve Qatar — it runs every airline and picks
-- an account by its airline code. Add a Qatar Privilege Club account in
-- /manage → Accounts, give it a saved sign-in, and searches use it.
--
-- Safe to re-run: the insert does nothing if the row already exists.
-- ---------------------------------------------------------------------------

insert into public.airlines (code, name, enabled, site_patterns, position) values
  ('qatar', 'Qatar Airways', false, array['https://www.qatarairways.com/app/booking/*'], 4)
on conflict (code) do nothing;

-- --- OPTIONAL: switch Qatar on now with a default points-pricing rule ---------
-- Uncomment to enable Qatar immediately with a starting rate (US dollars per
-- Avios — 0.013 is 1.3 cents; set your own). This mirrors how United is switched
-- on by `npm run owner:create`, and attributes the change to an owner account.
--
-- do $$
-- declare
--   qatar_id uuid;
--   owner_id uuid;
-- begin
--   select id into qatar_id from public.airlines where code = 'qatar';
--   select id into owner_id from public.profiles where role = 'owner' order by created_at limit 1;
--   if qatar_id is not null and owner_id is not null
--      and not exists (select 1 from public.price_rules where airline_id = qatar_id) then
--     insert into public.price_rules (
--       id, lineage_id, airline_id, match, rate_per_mile, add_taxes, rounding, currency,
--       effective_from, superseded_at, created_by, created_at
--     ) values (
--       gen_random_uuid(), gen_random_uuid(), qatar_id, '{"type":"default"}'::jsonb,
--       0.013, true, 0.01, 'USD', now(), null, owner_id, now()
--     );
--     update public.airlines set enabled = true where id = qatar_id;
--   end if;
-- end $$;
