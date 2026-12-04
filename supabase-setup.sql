-- Run this ONCE in Supabase: SQL Editor -> New query -> paste all of this -> Run.
-- It creates the table that stores visitor profiles, plus the rules for who can do what.
--
-- Rules:
--   * Anyone can READ profiles (except hidden ones) and CREATE a profile.
--   * Nobody can change or delete a profile directly. The only way is the
--     update_profile / delete_profile functions, which need the secret edit key
--     that was saved in the creator's browser.
--   * You (the site owner) can do anything from the Supabase dashboard,
--     e.g. set hidden = true or delete a row to remove a bad profile.

create table if not exists public.profiles (
  id          uuid primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 40),
  bio         text not null default '' check (char_length(bio) <= 300),
  highlights  jsonb not null default '[]' check (jsonb_typeof(highlights) = 'array' and jsonb_array_length(highlights) <= 8  and pg_column_size(highlights) < 2000),
  interests   jsonb not null default '[]' check (jsonb_typeof(interests)  = 'array' and jsonb_array_length(interests)  <= 12 and pg_column_size(interests)  < 2000),
  projects    jsonb not null default '[]' check (jsonb_typeof(projects)   = 'array' and jsonb_array_length(projects)   <= 8  and pg_column_size(projects)   < 4000),
  habits      jsonb not null default '[]' check (jsonb_typeof(habits)     = 'array' and jsonb_array_length(habits)     <= 12 and pg_column_size(habits)     < 2000),
  edit_token  uuid not null,
  hidden      boolean not null default false
);

alter table public.profiles enable row level security;

-- Visitors can see profiles that aren't hidden
drop policy if exists "read visible profiles" on public.profiles;
create policy "read visible profiles" on public.profiles
  for select to anon, authenticated using (hidden = false);

-- Visitors can create a profile (they can't make it pre-hidden or anything odd)
drop policy if exists "create a profile" on public.profiles;
create policy "create a profile" on public.profiles
  for insert to anon, authenticated with check (hidden = false);

-- Keep the secret edit key private: visitors can read every column EXCEPT edit_token
revoke all on public.profiles from anon, authenticated;
grant select (id, created_at, name, bio, highlights, interests, projects, habits) on public.profiles to anon, authenticated;
grant insert (id, name, bio, highlights, interests, projects, habits, edit_token) on public.profiles to anon, authenticated;

-- Edit your own profile (needs your edit key)
create or replace function public.update_profile(
  p_id uuid, p_token uuid, p_name text, p_bio text,
  p_highlights jsonb, p_interests jsonb, p_projects jsonb, p_habits jsonb
) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update profiles
     set name = p_name, bio = p_bio, highlights = p_highlights,
         interests = p_interests, projects = p_projects, habits = p_habits
   where id = p_id and edit_token = p_token;
  return found;
end $$;

-- Delete your own profile (needs your edit key)
create or replace function public.delete_profile(p_id uuid, p_token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from profiles where id = p_id and edit_token = p_token;
  return found;
end $$;

revoke all on function public.update_profile(uuid, uuid, text, text, jsonb, jsonb, jsonb, jsonb) from public;
revoke all on function public.delete_profile(uuid, uuid) from public;
grant execute on function public.update_profile(uuid, uuid, text, text, jsonb, jsonb, jsonb, jsonb) to anon, authenticated;
grant execute on function public.delete_profile(uuid, uuid) to anon, authenticated;
