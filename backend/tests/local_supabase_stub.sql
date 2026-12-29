-- ONLY for a plain local PostgreSQL. Never run this on Supabase.
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
-- Mimic the older permissive default so the migration's revoke is exercised.
alter default privileges in schema public grant all on tables to anon, authenticated;
