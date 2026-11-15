-- ============================================================================
--  SUPABASE AUTH -> PRISMA public.users SYNC
--  Apply in the Supabase SQL Editor (or as a dedicated SQL migration on the
--  Supabase database). This object lives in the `auth` schema, so it is NOT
--  managed by Prisma Migrate.
--
--  Why a trigger instead of an HTTP webhook?
--  - It runs inside the same transaction as the auth.users INSERT/UPDATE, so a
--    user can never exist in auth without a matching public.users row.
--  - No extra endpoint, shared secret, or retry logic to maintain.
--  - Works for email signup, Google OAuth, magic links, and admin-created users.
-- ============================================================================

create or replace function public.sync_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email  text := lower(coalesce(new.email, ''));
  v_name   text;
  v_avatar text;
begin
  -- This SaaS requires email accounts; ignore phone-only auth users.
  if v_email = '' then
    return new;
  end if;

  -- Metadata is present for email signup (options.data.name) and OAuth
  -- (full_name / name / avatar_url).
  v_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'display_name', '')
  );

  v_avatar := coalesce(
    nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
    nullif(new.raw_user_meta_data ->> 'picture', '')
  );

  insert into public.users as u (
    id,
    "authUserId",
    email,
    name,
    "avatarUrl",
    "emailVerifiedAt",
    "createdAt",
    "updatedAt"
  )
  values (
    gen_random_uuid(),
    new.id,
    v_email,
    coalesce(v_name, split_part(v_email, '@', 1)),
    v_avatar,
    new.email_confirmed_at,
    now(),
    now()
  )
  on conflict ("authUserId") do update
  set
    email              = excluded.email,
    -- Do NOT overwrite an app-edited name on every auth update. Only fill it
    -- when the public row somehow has an empty name.
    name               = coalesce(nullif(u.name, ''), excluded.name),
    "avatarUrl"        = coalesce(u."avatarUrl", excluded."avatarUrl"),
    "emailVerifiedAt"  = coalesce(excluded."emailVerifiedAt", u."emailVerifiedAt"),
    "updatedAt"        = now();

  return new;
end;
$$;

comment on function public.sync_auth_user() is
  'Mirrors Supabase auth.users into public.users for the event SaaS.';

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of email, email_confirmed_at, raw_user_meta_data
  on auth.users
  for each row
  execute function public.sync_auth_user();

-- ----------------------------------------------------------------------------
--  Soft-delete mirror (optional but recommended)
--  Deleting an auth user must never hard-delete financial / attendance history.
-- ----------------------------------------------------------------------------
create or replace function public.soft_delete_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.users
     set "isActive"  = false,
         "deletedAt" = coalesce("deletedAt", now()),
         "updatedAt" = now()
   where "authUserId" = old.id;

  return old;
end;
$$;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  after delete on auth.users
  for each row
  execute function public.soft_delete_auth_user();

-- ----------------------------------------------------------------------------
--  OPTIONAL: backfill users that existed before this trigger was installed.
--  Safe to run more than once (idempotent).
-- ----------------------------------------------------------------------------
insert into public.users (
  id,
  "authUserId",
  email,
  name,
  "avatarUrl",
  "emailVerifiedAt",
  "createdAt",
  "updatedAt"
)
select
  gen_random_uuid(),
  u.id,
  lower(u.email),
  coalesce(
    nullif(u.raw_user_meta_data ->> 'name', ''),
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'display_name', ''),
    split_part(lower(u.email), '@', 1)
  ),
  coalesce(
    nullif(u.raw_user_meta_data ->> 'avatar_url', ''),
    nullif(u.raw_user_meta_data ->> 'picture', '')
  ),
  u.email_confirmed_at,
  coalesce(u.created_at, now()),
  now()
from auth.users u
where u.email is not null
  and not exists (
    select 1 from public.users p where p."authUserId" = u.id
  )
  and not exists (
    select 1 from public.users p where p.email = lower(u.email)
  );
