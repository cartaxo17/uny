-- =============================================================================
-- UNY FINANCE — FIX SIGNUP TRIGGER ("Database error saving new user") & RLS
-- Fixes:
--   1. Bulletproof public.handle_new_user() trigger on auth.users:
--      - Explicitly generates telegram_pair_code via pg_catalog.gen_random_uuid()
--      - Handles conflicts on both id and email (on conflict do nothing)
--      - Grants execute to supabase_auth_admin and avoids aborting auth signup
--   2. Profiles RLS & grants:
--      - Disables FORCE RLS on profiles/audit_logs (keeps ENABLE RLS active for
--        anon/authenticated so SECURITY DEFINER triggers never fail)
--      - Adds profiles_insert_own policy + INSERT grant for authenticated fallback
--   3. Workspaces SELECT policy:
--      - Allows creator (created_by = auth.uid()) to read newly inserted workspace
--        during INSERT ... RETURNING * before workspace_members row is inserted
--   4. Backfills any auth.users missing a public.profiles row
-- =============================================================================

-- 1. Ensure supabase_auth_admin can invoke trigger & tables safely
grant usage on schema public to supabase_auth_admin;
grant insert, select, update on public.profiles to supabase_auth_admin;
grant select, insert, update on public.profiles to authenticated;

-- Keep ENABLE RLS strictly active for anon/authenticated, but avoid FORCE RLS
-- breaking SECURITY DEFINER triggers (handle_new_user / log_rbac_change)
alter table public.profiles enable row level security;
alter table public.profiles no force row level security;

alter table public.audit_logs enable row level security;
alter table public.audit_logs no force row level security;

-- Allow authenticated users to insert their own profile row (safe fallback)
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

-- 2. Bulletproof handle_new_user() trigger function
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_name text;
  v_initials text;
  v_pair_code text;
begin
  v_email := coalesce(
    nullif(lower(trim(new.email)), ''),
    new.id::text || '@user.uny.local'
  );
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(v_email, '@', 1), ''),
    'Usuário'
  );
  v_initials := coalesce(
    nullif(upper(left(regexp_replace(v_name, '\s+', '', 'g'), 2)), ''),
    'UN'
  );
  v_pair_code := 'UNY-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 4));

  insert into public.profiles (id, name, email, avatar_initials, telegram_pair_code)
  values (
    new.id,
    v_name,
    v_email,
    v_initials,
    v_pair_code
  )
  on conflict do nothing;

  return new;
exception
  when others then
    raise warning 'public.handle_new_user failed for user %: %', new.id, sqlerrm;
    return new;
end;
$$;

grant execute on function public.handle_new_user() to supabase_auth_admin;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Fix workspaces_select so INSERT ... RETURNING * succeeds before membership insert
drop policy if exists workspaces_select on public.workspaces;
create policy workspaces_select on public.workspaces
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or (select private.workspace_role(id)) is not null
  );

-- 4. Backfill any existing auth.users that do not yet have a profile row
insert into public.profiles (id, name, email, avatar_initials, telegram_pair_code)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'name'), ''), nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Usuário'),
  coalesce(nullif(lower(trim(u.email)), ''), u.id::text || '@user.uny.local'),
  coalesce(nullif(upper(left(regexp_replace(coalesce(nullif(trim(u.raw_user_meta_data ->> 'name'), ''), split_part(coalesce(u.email, 'UN'), '@', 1)), '\s+', '', 'g'), 2)), ''), 'UN'),
  'UNY-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 4))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict do nothing;
