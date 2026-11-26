-- claim_scan / finish_scan: idempotency, concurrency guard, leases, cancel,
-- re-run rules and configurable limits. Called as service_role, like the
-- analyze-scan Edge Function does.
--
-- Note: true parallel requests (two connections at once) cannot be simulated in
-- one pgTAP transaction. The row lock + ON CONFLICT path is covered here
-- sequentially; the parallel case is in the integration checklist (docs/DATABASE.md).
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email) values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local'),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local');

-- ── Clients cannot call the server functions ────────────────────────────────
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';
set local role authenticated;
select throws_ok(
  $$select * from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000001',
      'electronics', '', null, null, 'Minor scratches', '{}',
      array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])$$,
  '42501', null, 'authenticated cannot call claim_scan');
select throws_ok(
  $$select public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000001', 'cancelled')$$,
  '42501', null, 'authenticated cannot call finish_scan');
reset role;

set local role service_role;

-- ── First claim, same request, competing request ────────────────────────────
select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000001',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Minor scratches', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'claimed', 'first request claims a new scan');

select results_eq(
  $$select status, analysis_count, lease_expires_at is not null from public.scans where client_ref = 'scn_claim_01'$$,
  $$values ('processing'::text, 1, true)$$, 'new scan is processing with a lease');

select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000001',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Minor scratches', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'same_request', 'the same request id again is idempotent');

select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000002',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Minor scratches', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'busy', 'a second request while processing is refused');

select is((select count(*)::int from public.scans where client_ref = 'scn_claim_01'), 1, 'still exactly one row');

-- ── finish_scan guards ──────────────────────────────────────────────────────
select is(
  public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_wrong_01', 'completed',
                     '{"name": "iPhone 13"}', '{"estimate": 5000000, "listings": []}'),
  false, 'a request that does not own the row cannot finish it');

select throws_ok(
  $$select public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000001', 'completed')$$,
  '23514', null, 'completed without a result is rejected');

select throws_ok(
  $$select public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000001', 'processing')$$,
  '22023', null, 'finish_scan rejects a non-final status');

select is(
  public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000001', 'completed',
                     '{"name": "iPhone 13", "model": "A2633"}', '{"estimate": 5000000, "listings": []}'),
  true, 'the owning request completes the scan');

select results_eq(
  $$select status, lease_expires_at is null, result is not null from public.scans where client_ref = 'scn_claim_01'$$,
  $$values ('completed'::text, true, true)$$, 'completed: lease cleared, result stored');

select is(
  public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000001', 'completed',
                     '{"name": "x"}', '{"estimate": 1, "listings": []}'),
  false, 'finishing twice does nothing');

-- ── Re-run with unchanged input keeps the result; cancel keeps it too ──────
select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000002',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Minor scratches', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'claimed', 'a re-run with a new request id is claimed');

select results_eq(
  $$select status, analysis_count, result is not null from public.scans where client_ref = 'scn_claim_01'$$,
  $$values ('processing'::text, 2, true)$$, 'unchanged input keeps the previous result during the re-run');

select is(
  public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000002', 'cancelled'),
  true, 'the running request can be cancelled');

select results_eq(
  $$select status, result is not null from public.scans where client_ref = 'scn_claim_01'$$,
  $$values ('cancelled'::text, true)$$, 'cancelling a plain retry keeps the earlier result');

-- ── Re-run with changed input clears result and saved ───────────────────────
update public.scans set saved = true where client_ref = 'scn_claim_01';

select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000003',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Cracked back glass', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'claimed', 'a re-run with edited defects is claimed');

select results_eq(
  $$select result is null, identity is null, saved, defects from public.scans where client_ref = 'scn_claim_01'$$,
  $$values (true, true, false, 'Cracked back glass'::text)$$,
  'changed input clears the old result, identity and saved flag');

-- ── Lease expiry (timeout) and late results ─────────────────────────────────
select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000004',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Cracked back glass', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'busy', 'busy while the lease is valid');

update public.scans set lease_expires_at = now() - interval '1 second' where client_ref = 'scn_claim_01';

select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000004',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Cracked back glass', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'claimed', 'an expired lease can be taken over');

select is(
  public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000003', 'completed',
                     '{"name": "late"}', '{"estimate": 1, "listings": []}'),
  false, 'a late result from the superseded request is discarded');

select is(
  public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000004', 'failed',
                     null, null, 'timeout'),
  true, 'the current request can record a failure');

select results_eq(
  $$select status, error_code, lease_expires_at is null from public.scans where client_ref = 'scn_claim_01'$$,
  $$values ('failed'::text, 'timeout'::text, true)$$, 'failure stored with its error code');

-- ── Re-run limit (configurable: 10 re-runs) ─────────────────────────────────
update public.scans set analysis_count = 11 where client_ref = 'scn_claim_01';   -- 10 re-runs done
select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000005',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Cracked back glass', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'busy', 'the 11th re-run is refused');

update public.scans set analysis_count = 10 where client_ref = 'scn_claim_01';   -- 9 re-runs done
select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000005',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Cracked back glass', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'claimed', 'the 10th re-run is allowed');
select ok(public.finish_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000005', 'cancelled'),
          'the 10th re-run can be finished');

-- ── Deleted scans cannot be re-run ──────────────────────────────────────────
update public.scans set deleted_at = now() where client_ref = 'scn_claim_01';
select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_01', 'req_000006',
     'electronics', 'iPhone 13 128GB', 'A2633', 2021::smallint, 'Cracked back glass', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_01/photo_1.jpg'])),
  'busy', 'a deleted scan cannot be claimed');

-- ── Photo path validation ───────────────────────────────────────────────────
select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_02', 'req_100001',
     'electronics', '', null, null, 'x', '{}', p)),
  'invalid_input', format('rejects photo paths: %s', label))
  from (values
    (array['22222222-2222-4222-8222-222222222222/scn_claim_02/photo_1.jpg'], 'another user''s folder'),
    (array['11111111-1111-4111-8111-111111111111/scn_other_1/photo_1.jpg'], 'another scan''s folder'),
    (array['11111111-1111-4111-8111-111111111111/scn_claim_02/photo_1.png'], 'not .jpg'),
    (array['11111111-1111-4111-8111-111111111111/scn_claim_02/sub/photo_1.jpg'], 'nested folder'),
    (array['11111111-1111-4111-8111-111111111111/scn_claim_02/.jpg'], 'empty file name'),
    (array['11111111-1111-4111-8111-111111111111/scn_claim_02/../x.jpg'], 'path traversal'),
    (array['11111111-1111-4111-8111-111111111111/scn_claim_02/a.jpg',
           '11111111-1111-4111-8111-111111111111/scn_claim_02/a.jpg'], 'duplicates'),
    (array[]::text[], 'no photos'),
    (array(select '11111111-1111-4111-8111-111111111111/scn_claim_02/photo_' || i || '.jpg'
             from generate_series(1, 7) as i), '7 photos (limit 6)')
  ) as t(p, label);

select is((select count(*)::int from public.scans where client_ref = 'scn_claim_02'), 0,
          'invalid input creates no row');

select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_02', 'req_100002',
     'electronics', '', null, null, 'x', '{}',
     array(select '11111111-1111-4111-8111-111111111111/scn_claim_02/photo_' || i || '.jpg'
             from generate_series(1, 6) as i))),
  'claimed', '6 photos are accepted');

select throws_ok(
  $$select * from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_bad', 'req_100003',
      'furniture', '', null, null, 'x', '{}',
      array['11111111-1111-4111-8111-111111111111/scn_claim_bad/photo_1.jpg'])$$,
  '23514', null, 'unknown category is rejected by the table check');

-- ── Daily new-scan limit (configurable) ─────────────────────────────────────
reset role;
update private.settings set daily_new_scan_limit = 3;   -- A already has 2 scans today
set local role service_role;

select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_03', 'req_200001',
     'other', '', null, null, 'x', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_03/photo_1.jpg'])),
  'claimed', 'third new scan today is allowed (limit 3)');

select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_04', 'req_200002',
     'other', '', null, null, 'x', '{}',
     array['11111111-1111-4111-8111-111111111111/scn_claim_04/photo_1.jpg'])),
  'rate_limited', 'fourth new scan today is rate limited');

-- ── Users are isolated: same client_ref for B is a different scan ──────────
select is(
  (select outcome from public.claim_scan('22222222-2222-4222-8222-222222222222', 'scn_claim_01', 'req_300001',
     'vehicles', '', null, null, 'Dents', '{}',
     array['22222222-2222-4222-8222-222222222222/scn_claim_01/photo_1.jpg'])),
  'claimed', 'B''s scan with the same client_ref is separate');

select is((select count(*)::int from public.scans where client_ref = 'scn_claim_01'), 2,
          'one row per user for the same client_ref');

reset role;

-- ── Configurable photo limit ────────────────────────────────────────────────
update private.settings set max_photos_per_scan = 7, daily_new_scan_limit = 30;
set local role service_role;
select is(
  (select outcome from public.claim_scan('11111111-1111-4111-8111-111111111111', 'scn_claim_05', 'req_400001',
     'electronics', '', null, null, 'x', '{}',
     array(select '11111111-1111-4111-8111-111111111111/scn_claim_05/photo_' || i || '.jpg'
             from generate_series(1, 7) as i))),
  'claimed', 'raising max_photos_per_scan to 7 takes effect');
reset role;

select * from finish();
rollback;
