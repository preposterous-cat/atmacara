-- ============================================================================
--  SUPABASE STORAGE — EVENT ASSETS
--  Run once per Supabase project (SQL Editor). Idempotent.
--
--  Uploads are performed server-side by `services/storage.ts`. When
--  SUPABASE_SERVICE_ROLE_KEY is configured the service-role key bypasses RLS;
--  otherwise the cookie-bound authenticated client is used and these policies
--  enforce that only OWNER / ADMIN / ORGANIZER members of a tenant can write
--  inside their own `<tenantId>/...` folder.
--
--  Dashboard alternative:
--    Storage → New bucket → name: event-assets, Public: ON,
--    file size limit: 3 MB, allowed MIME types: image/png, image/jpeg.
--  Then run only the policy section below.
-- ============================================================================

-- 1) Public bucket with a hard 3 MB limit and image-only MIME types.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'event-assets',
  'event-assets',
  true,
  3145728, -- 3 MB
  array['image/png', 'image/jpeg']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2) Anyone may read public event assets (required by the public landing page).
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'event_assets_public_read'
  ) then
    create policy "event_assets_public_read"
      on storage.objects
      for select
      using (bucket_id = 'event-assets');
  end if;
end $$;

-- 3) Tenant event managers may upload inside their own tenant folder.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'event_assets_tenant_insert'
  ) then
    create policy "event_assets_tenant_insert"
      on storage.objects
      for insert
      to authenticated
      with check (
        bucket_id = 'event-assets'
        and (storage.foldername(name))[1] in (
          select m."tenantId"::text
          from public.memberships m
          where m."userId" = auth.uid()
            and m.status::text = 'ACTIVE'
            and m.role::text in ('OWNER', 'ADMIN', 'ORGANIZER')
        )
      );
  end if;
end $$;

-- 4) Same scope for replacing / removing an asset.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'event_assets_tenant_update'
  ) then
    create policy "event_assets_tenant_update"
      on storage.objects
      for update
      to authenticated
      using (
        bucket_id = 'event-assets'
        and (storage.foldername(name))[1] in (
          select m."tenantId"::text
          from public.memberships m
          where m."userId" = auth.uid()
            and m.status::text = 'ACTIVE'
            and m.role::text in ('OWNER', 'ADMIN', 'ORGANIZER')
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'event_assets_tenant_delete'
  ) then
    create policy "event_assets_tenant_delete"
      on storage.objects
      for delete
      to authenticated
      using (
        bucket_id = 'event-assets'
        and (storage.foldername(name))[1] in (
          select m."tenantId"::text
          from public.memberships m
          where m."userId" = auth.uid()
            and m.status::text = 'ACTIVE'
            and m.role::text in ('OWNER', 'ADMIN', 'ORGANIZER')
        )
      );
  end if;
end $$;
