-- United account auto sign-in: the email and password the worker types into
-- United's sign-in box so nobody signs in by hand. The account itself is NOT
-- in this database — it lives on the search computer, in the worker's
-- state.json, keyed by a uuid the worker makes. This table only adds the saved
-- sign-in for that account id.
--
-- The password is encrypted by the website's server BEFORE it is written here
-- (AES-256-GCM, key UNITED_CREDENTIALS_KEY in the server's environment), so a
-- dump of this table never reveals a password. The email is kept in clear, to
-- show which account a saved sign-in belongs to.
--
-- Like every other table: row level security on, no policies, nothing for the
-- browser roles. Only the website's server (POSTGRES_URL) ever reads or writes
-- it; the browser talks to the server, never to the database.
create table public.united_credentials (
  -- The worker's account id. A plain text uuid: no foreign key, because the
  -- accounts are not rows in this database.
  account_id text primary key,
  email text not null,
  -- AES-256-GCM, base64 of iv ∥ tag ∥ ciphertext. Never the password in clear.
  password_cipher text not null,
  -- The admin who last saved it, for a trail. No foreign key, like the rest of
  -- the history: it stays readable after the person leaves the team.
  updated_by uuid,
  updated_at timestamptz not null default now()
);

alter table public.united_credentials enable row level security;
