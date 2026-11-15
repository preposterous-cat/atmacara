-- ============================================================================
--  ROW LEVEL SECURITY HARDENING (RECOMMENDED - RUN AFTER MIGRATIONS)
--
--  Supabase exposes tables in the `public` schema through its Data API
--  (PostgREST) to the `anon` and `authenticated` roles. Prisma connects as
--  the database owner and bypasses RLS, so this application must deny direct
--  client access to every public table.
--
--  With RLS enabled and NO policies, anon/authenticated get zero rows and
--  cannot write. All application access goes through Prisma on the server.
--
--  If you later query Supabase directly from the browser (not recommended for
--  this architecture), add narrowly scoped policies for those tables only.
--
--  NOTE: If Prisma is ever switched to a non-owner database role, that role
--  must be granted the required table privileges (and/or BYPASSRLS).
-- ============================================================================

do $$
declare
  table_record record;
begin
  for table_record in
    select tablename
    from pg_tables
    where schemaname = 'public'
  loop
    execute format(
      'alter table public.%I enable row level security',
      table_record.tablename
    );
  end loop;
end;
$$;

-- Verification: every row should show rowsecurity = true.
-- select tablename, rowsecurity
-- from pg_tables
-- where schemaname = 'public'
-- order by tablename;
