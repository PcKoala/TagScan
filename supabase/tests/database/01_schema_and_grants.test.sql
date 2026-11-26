-- Schema, grants and function privileges.
-- Run with: supabase test db   (local stack only; never against production)
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- ── Tables and RLS ──────────────────────────────────────────────────────────
select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'scans', 'scans table exists');
select has_table('private', 'settings', 'private.settings exists');

select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS enabled on profiles');
select ok((select relrowsecurity from pg_class where oid = 'public.scans'::regclass), 'RLS enabled on scans');

-- ── Settings defaults (approved MVP limits) ──────────────────────────────────
select is((select daily_new_scan_limit from private.settings), 30, 'daily new-scan limit is 30');
select is((select max_reruns_per_scan from private.settings), 10, 're-run limit is 10');
select is((select max_photos_per_scan from private.settings), 6, 'photo limit is 6');
select is((select lease_seconds from private.settings), 90, 'lease is 90 s');
select is((select purge_after_days from private.settings), 30, 'purge after 30 days');
select throws_ok($$insert into private.settings default values$$, '23505', null, 'settings is a single row');

-- ── Table privileges ────────────────────────────────────────────────────────
select table_privs_are('public', 'scans', 'anon', array[]::text[], 'anon has no table privileges on scans');
select table_privs_are('public', 'profiles', 'anon', array[]::text[], 'anon has no table privileges on profiles');
select table_privs_are('public', 'scans', 'authenticated', array['SELECT'], 'authenticated: only SELECT at table level on scans');
select table_privs_are('public', 'profiles', 'authenticated', array['SELECT'], 'authenticated: only SELECT at table level on profiles');
select table_privs_are('private', 'settings', 'authenticated', array[]::text[], 'authenticated cannot touch settings');

-- ── Column privileges: clients may update only these ───────────────────────
select ok(has_column_privilege('authenticated', 'public.scans', 'saved', 'UPDATE'), 'authenticated may update scans.saved');
select ok(has_column_privilege('authenticated', 'public.scans', 'deleted_at', 'UPDATE'), 'authenticated may update scans.deleted_at');
select ok(not has_column_privilege('authenticated', 'public.scans', c, 'UPDATE'),
          format('authenticated may NOT update scans.%s', c))
  from unnest(array['user_id', 'client_ref', 'category_id', 'description', 'model', 'year', 'defects',
                    'extras', 'photo_paths', 'status', 'identity', 'result', 'error_code',
                    'request_id', 'lease_expires_at', 'analysis_count', 'created_at']) as c;
select ok(not has_column_privilege('authenticated', 'public.scans', c, 'INSERT'),
          format('authenticated may NOT insert scans.%s', c))
  from unnest(array['user_id', 'client_ref', 'defects', 'status', 'result']) as c;
select ok(not has_column_privilege('authenticated', 'public.profiles', 'id', 'UPDATE'), 'authenticated may NOT update profiles.id');
select ok(has_column_privilege('authenticated', 'public.profiles', 'display_name', 'UPDATE'), 'authenticated may update display_name');

-- ── Function privileges ─────────────────────────────────────────────────────
select ok(has_function_privilege('authenticated', 'public.scan_stats()', 'EXECUTE'), 'authenticated can call scan_stats');
select ok(not has_function_privilege('anon', 'public.scan_stats()', 'EXECUTE'), 'anon cannot call scan_stats');

select ok(not has_function_privilege(r, f, 'EXECUTE'), format('%s cannot execute %s', r, f))
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array[
         'public.claim_scan(uuid, text, text, text, text, text, smallint, text, jsonb, text[])',
         'public.finish_scan(uuid, text, text, text, jsonb, jsonb, text)',
         'public.list_purgeable_scans(integer)',
         'public.purge_scans(uuid[])'
       ]) as f;

select ok(has_function_privilege('service_role', f, 'EXECUTE'), format('service_role can execute %s', f))
  from unnest(array[
    'public.claim_scan(uuid, text, text, text, text, text, smallint, text, jsonb, text[])',
    'public.finish_scan(uuid, text, text, text, jsonb, jsonb, text)',
    'public.list_purgeable_scans(integer)',
    'public.purge_scans(uuid[])'
  ]) as f;

select ok(not has_schema_privilege('authenticated', 'private', 'USAGE'), 'authenticated has no access to schema private');
select ok(not has_schema_privilege('anon', 'private', 'USAGE'), 'anon has no access to schema private');

-- No SECURITY DEFINER functions in exposed schema public.
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef),
  0, 'no SECURITY DEFINER functions in public');

-- ── Profile trigger ─────────────────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email)
values ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'new@test.local');
select ok(exists (select 1 from public.profiles where id = '33333333-3333-4333-8333-333333333333'),
          'a new auth user gets a profile row');

delete from auth.users where id = '33333333-3333-4333-8333-333333333333';
select ok(not exists (select 1 from public.profiles where id = '33333333-3333-4333-8333-333333333333'),
          'deleting the auth user deletes the profile');

select * from finish();
rollback;
