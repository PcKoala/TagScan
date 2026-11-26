-- 30-day retention: which scans are purgeable, and that purge_scans re-checks,
-- deletes the rows and returns their photo paths. The purge-deleted Edge Function
-- then removes those files through the Storage API (its own integration test).
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email) values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local');

-- Inserts set times directly (the update trigger does not run on insert).
insert into public.scans
  (id, user_id, client_ref, category_id, defects, photo_paths, status, error_code, request_id,
   result, lease_expires_at, deleted_at, created_at, updated_at)
values
  -- D1: soft-deleted 31 days ago → purge
  ('dddddddd-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'scn_d1_ref', 'electronics', 'x',
   array['11111111-1111-4111-8111-111111111111/scn_d1_ref/p.jpg'], 'completed', null, 'req_d1_0001',
   '{"estimate": 1, "listings": []}', null, now() - interval '31 days', now() - interval '40 days', now() - interval '31 days'),
  -- D2: soft-deleted 10 days ago → keep
  ('dddddddd-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'scn_d2_ref', 'electronics', 'x',
   array['11111111-1111-4111-8111-111111111111/scn_d2_ref/p.jpg'], 'completed', null, 'req_d2_0001',
   '{"estimate": 1, "listings": []}', null, now() - interval '10 days', now() - interval '20 days', now() - interval '10 days'),
  -- F1: failed, never priced, untouched for 31 days → purge
  ('dddddddd-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'scn_f1_ref', 'electronics', 'x',
   array['11111111-1111-4111-8111-111111111111/scn_f1_ref/p.jpg'], 'failed', 'provider_error', 'req_f1_0001',
   null, null, null, now() - interval '31 days', now() - interval '31 days'),
  -- F2: failed 5 days ago → keep
  ('dddddddd-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'scn_f2_ref', 'electronics', 'x',
   array['11111111-1111-4111-8111-111111111111/scn_f2_ref/p.jpg'], 'failed', 'timeout', 'req_f2_0001',
   null, null, null, now() - interval '5 days', now() - interval '5 days'),
  -- C1: completed long ago, not deleted → keep forever
  ('dddddddd-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'scn_c1_ref', 'electronics', 'x',
   array['11111111-1111-4111-8111-111111111111/scn_c1_ref/p.jpg'], 'completed', null, 'req_c1_0001',
   '{"estimate": 1, "listings": []}', null, null, now() - interval '90 days', now() - interval '90 days'),
  -- P1: stuck processing (lease expired 31 days ago), never priced → purge
  ('dddddddd-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'scn_p1_ref', 'electronics', 'x',
   array['11111111-1111-4111-8111-111111111111/scn_p1_ref/p.jpg'], 'processing', null, 'req_p1_0001',
   null, now() - interval '31 days', null, now() - interval '31 days', now() - interval '31 days');

-- ── Clients cannot purge ────────────────────────────────────────────────────
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';
set local role authenticated;
select throws_ok($$select * from public.list_purgeable_scans(100)$$, '42501', null,
                 'authenticated cannot list purgeable scans');
select throws_ok($$select public.purge_scans(array['dddddddd-0000-4000-8000-000000000005'::uuid])$$, '42501', null,
                 'authenticated cannot purge');
reset role;

-- ── service_role (purge-deleted Edge Function) ──────────────────────────────
set local role service_role;

select bag_eq(
  $$select scan_id from public.list_purgeable_scans(100)$$,
  $$values ('dddddddd-0000-4000-8000-000000000001'::uuid),
           ('dddddddd-0000-4000-8000-000000000003'::uuid),
           ('dddddddd-0000-4000-8000-000000000006'::uuid)$$,
  'purgeable: deleted > 30 days, and never-priced rows untouched > 30 days');

select is((select count(*)::int from public.list_purgeable_scans(1)), 1, 'the batch size is respected');

select is((select photo_paths from public.list_purgeable_scans(100)
            where scan_id = 'dddddddd-0000-4000-8000-000000000001'),
          array['11111111-1111-4111-8111-111111111111/scn_d1_ref/p.jpg'],
          'photo paths are returned so the function can delete them from Storage');

select bag_eq(
  $$select scan_id, photo_paths from public.purge_scans(array[
      'dddddddd-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000002',
      'dddddddd-0000-4000-8000-000000000003', 'dddddddd-0000-4000-8000-000000000004',
      'dddddddd-0000-4000-8000-000000000005', 'dddddddd-0000-4000-8000-000000000006']::uuid[])$$,
  $$values ('dddddddd-0000-4000-8000-000000000001'::uuid, array['11111111-1111-4111-8111-111111111111/scn_d1_ref/p.jpg']),
           ('dddddddd-0000-4000-8000-000000000003'::uuid, array['11111111-1111-4111-8111-111111111111/scn_f1_ref/p.jpg']),
           ('dddddddd-0000-4000-8000-000000000006'::uuid, array['11111111-1111-4111-8111-111111111111/scn_p1_ref/p.jpg'])$$,
  'purge_scans deletes only still-purgeable rows (even if given others) and returns exactly their photo paths');

select bag_eq(
  $$select id from public.scans$$,
  $$values ('dddddddd-0000-4000-8000-000000000002'::uuid),
           ('dddddddd-0000-4000-8000-000000000004'::uuid),
           ('dddddddd-0000-4000-8000-000000000005'::uuid)$$,
  'recent deletions, recent failures and live scans remain');

select is((select count(*)::int from public.purge_scans(array['dddddddd-0000-4000-8000-000000000002']::uuid[])), 0,
          'a scan deleted 10 days ago is not purged and returns no paths');
reset role;

-- Restored between listing and purging: the row is kept, so its photos are kept too.
-- R1 is inserted (not updated) so its deletion time can be in the past.
insert into public.scans
  (id, user_id, client_ref, category_id, defects, photo_paths, status, request_id,
   result, deleted_at, created_at, updated_at)
values
  ('dddddddd-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'scn_r1_ref', 'electronics', 'x',
   array['11111111-1111-4111-8111-111111111111/scn_r1_ref/p.jpg'], 'completed', 'req_r1_0001',
   '{"estimate": 1, "listings": []}', now() - interval '31 days', now() - interval '40 days', now() - interval '31 days');

set local role service_role;
select ok(exists (select 1 from public.list_purgeable_scans(100) where scan_id = 'dddddddd-0000-4000-8000-000000000007'),
          'R1 is listed as purgeable');
reset role;

update public.scans set deleted_at = null where id = 'dddddddd-0000-4000-8000-000000000007';  -- user restores it

set local role service_role;
select is((select count(*)::int from public.purge_scans(array['dddddddd-0000-4000-8000-000000000007']::uuid[])), 0,
          'a scan restored after listing is not purged, so no photo paths are returned for deletion');
reset role;
select ok(exists (select 1 from public.scans where id = 'dddddddd-0000-4000-8000-000000000007'),
          'the restored scan still exists');

-- ── Retention is configurable ───────────────────────────────────────────────
update private.settings set purge_after_days = 7;
set local role service_role;
select bag_eq(
  $$select scan_id from public.list_purgeable_scans(100)$$,
  $$values ('dddddddd-0000-4000-8000-000000000002'::uuid)$$,
  'with a 7-day retention, the 10-day-old deletion becomes purgeable');
reset role;

select * from finish();
rollback;
