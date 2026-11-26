-- Row Level Security and client write rules for scans and profiles.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- ── Fixtures (as postgres, bypassing RLS) ───────────────────────────────────
-- User A = 1111…, user B = 2222…
insert into auth.users (id, instance_id, aud, role, email) values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local'),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local');

insert into public.scans (id, user_id, client_ref, category_id, defects, photo_paths, status, error_code, request_id, identity, result) values
  -- A1: completed
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'scn_a1_ref', 'electronics', 'Minor scratches',
   array['11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_1.jpg'], 'completed', null, 'req_a1_0001',
   '{"name": "iPhone 13", "model": "A2633"}', '{"estimate": 5000000, "listings": []}'),
  -- A2: failed, no result
  ('aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'scn_a2_ref', 'electronics', 'Cracked screen',
   array['11111111-1111-4111-8111-111111111111/scn_a2_ref/photo_1.jpg'], 'failed', 'provider_error', 'req_a2_0001', null, null),
  -- A3: completed, same item as A1 (same fingerprint: case and trailing space ignored)
  ('aaaaaaaa-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'scn_a3_ref', 'electronics', 'minor scratches ',
   array['11111111-1111-4111-8111-111111111111/scn_a3_ref/photo_1.jpg'], 'completed', null, 'req_a3_0001',
   '{"name": "iphone 13", "model": "a2633"}', '{"estimate": 5100000, "listings": []}'),
  -- B1: B's completed scan
  ('bbbbbbbb-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'scn_b1_ref', 'vehicles', 'Dents',
   array['22222222-2222-4222-8222-222222222222/scn_b1_ref/photo_1.jpg'], 'completed', null, 'req_b1_0001',
   '{"name": "Honda Beat"}', '{"estimate": 9000000, "listings": []}');

-- ── Data integrity (as postgres) ────────────────────────────────────────────
select throws_ok(
  $$insert into public.scans (user_id, client_ref, category_id, defects, photo_paths, status, request_id, result)
    values ('11111111-1111-4111-8111-111111111111', 'scn_bad_url', 'electronics', 'x',
            array['11111111-1111-4111-8111-111111111111/scn_bad_url/p.jpg'], 'completed', 'req_bad_url',
            '{"listings": [{"title": "x", "simulated": true, "url": "https://example.com/x"}]}')$$,
  '23514', null, 'a simulated listing with a URL is rejected (never invent marketplace URLs)');

select throws_ok(
  $$insert into public.scans (user_id, client_ref, category_id, defects, photo_paths, status, request_id)
    values ('11111111-1111-4111-8111-111111111111', 'scn_no_result', 'electronics', 'x',
            array['11111111-1111-4111-8111-111111111111/scn_no_result/p.jpg'], 'completed', 'req_no_result')$$,
  '23514', null, 'completed requires a result');

select throws_ok(
  $$insert into public.scans (user_id, client_ref, category_id, defects, photo_paths, status, request_id)
    values ('11111111-1111-4111-8111-111111111111', 'scn_no_lease', 'electronics', 'x',
            array['11111111-1111-4111-8111-111111111111/scn_no_lease/p.jpg'], 'processing', 'req_no_lease')$$,
  '23514', null, 'processing requires a lease');

select throws_ok(
  $$insert into public.scans (user_id, client_ref, category_id, defects, photo_paths, status, error_code, request_id)
    values ('11111111-1111-4111-8111-111111111111', 'scn_bad_cat', 'furniture', 'x',
            array['11111111-1111-4111-8111-111111111111/scn_bad_cat/p.jpg'], 'failed', 'internal', 'req_bad_cat')$$,
  '23514', null, 'unknown category is rejected');

-- ── anon (no session) ───────────────────────────────────────────────────────
set local role anon;
select throws_ok($$select * from public.scans$$, '42501', null, 'anon cannot read scans');
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon cannot read profiles');
select throws_ok($$select * from public.scan_stats()$$, '42501', null, 'anon cannot call scan_stats');
reset role;

-- ── Signed in as A ──────────────────────────────────────────────────────────
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';
set local role authenticated;

select is((select count(*)::int from public.scans), 3, 'A sees only her own 3 scans');
select is((select count(*)::int from public.scans where user_id = '22222222-2222-4222-8222-222222222222'), 0,
          'A sees none of B''s scans');
select is((select count(*)::int from public.profiles), 1, 'A sees only her own profile');

-- Forbidden writes
select throws_ok($$update public.scans set defects = 'tampered' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
                 '42501', null, 'A cannot change item details');
select throws_ok($$update public.scans set status = 'completed' where id = 'aaaaaaaa-0000-4000-8000-000000000002'$$,
                 '42501', null, 'A cannot change status');
select throws_ok($$update public.scans set result = '{"estimate": 1}' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
                 '42501', null, 'A cannot change the result');
select throws_ok($$update public.scans set user_id = '22222222-2222-4222-8222-222222222222' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
                 '42501', null, 'A cannot reassign ownership');
select throws_ok($$update public.scans set request_id = 'req_hijack_01' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
                 '42501', null, 'A cannot change request_id');
select throws_ok(
  $$insert into public.scans (user_id, client_ref, category_id, defects, photo_paths, status, request_id)
    values ('11111111-1111-4111-8111-111111111111', 'scn_direct', 'electronics', 'x',
            array['11111111-1111-4111-8111-111111111111/scn_direct/p.jpg'], 'failed', 'req_direct')$$,
  '42501', null, 'A cannot insert scans directly');
select throws_ok($$delete from public.scans where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
                 '42501', null, 'A cannot hard-delete scans');

-- Other user's rows: silently untouched (RLS filters them out)
select lives_ok($$update public.scans set saved = true where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$,
                'updating B''s scan runs without error');
select lives_ok($$update public.scans set deleted_at = now() where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$,
                'soft-deleting B''s scan runs without error');
select lives_ok($$update public.profiles set display_name = 'hacked' where id = '22222222-2222-4222-8222-222222222222'$$,
                'updating B''s profile runs without error');

-- Allowed writes
select lives_ok($$update public.scans set saved = true where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$, 'A can save A1');
select is((select saved from public.scans where id = 'aaaaaaaa-0000-4000-8000-000000000001'), true, 'A1 is saved');

select throws_ok($$update public.scans set saved = true where id = 'aaaaaaaa-0000-4000-8000-000000000002'$$,
                 '23514', null, 'a scan without a result cannot be saved');
select throws_ok($$update public.scans set saved = true where id = 'aaaaaaaa-0000-4000-8000-000000000003'$$,
                 '23505', null, 'saving the same item twice is rejected (already saved)');

select lives_ok($$update public.scans set deleted_at = '2000-01-01' where id = 'aaaaaaaa-0000-4000-8000-000000000003'$$,
                'A can soft-delete A3');
select is((select deleted_at from public.scans where id = 'aaaaaaaa-0000-4000-8000-000000000003'), now(),
          'deleted_at uses the server clock, not the client value');
select lives_ok($$update public.scans set deleted_at = '2001-01-01' where id = 'aaaaaaaa-0000-4000-8000-000000000003'$$,
                'setting deleted_at again runs');
select is((select deleted_at from public.scans where id = 'aaaaaaaa-0000-4000-8000-000000000003'), now(),
          'an existing deletion time is never moved');
select lives_ok($$update public.scans set deleted_at = null where id = 'aaaaaaaa-0000-4000-8000-000000000003'$$,
                'A can restore A3 (Undo)');
select is((select deleted_at from public.scans where id = 'aaaaaaaa-0000-4000-8000-000000000003'), null::timestamptz,
          'A3 is restored');

select lives_ok($$update public.profiles set display_name = 'Aruna', default_category = 'vehicles'
                  where id = '11111111-1111-4111-8111-111111111111'$$, 'A can update her preferences');
select throws_ok($$update public.profiles set default_category = 'furniture' where id = '11111111-1111-4111-8111-111111111111'$$,
                 '23514', null, 'invalid default category is rejected');

select results_eq($$select total_scans::int, saved_items::int, recent_scans::int from public.scan_stats()$$,
                  $$values (2, 1, 2)$$, 'scan_stats counts only A''s visible, priced scans');

reset role;

-- ── Verify B was untouched (as postgres) ────────────────────────────────────
select is((select saved from public.scans where id = 'bbbbbbbb-0000-4000-8000-000000000001'), false, 'B1 was not saved by A');
select is((select deleted_at from public.scans where id = 'bbbbbbbb-0000-4000-8000-000000000001'), null::timestamptz,
          'B1 was not deleted by A');
select is((select display_name from public.profiles where id = '22222222-2222-4222-8222-222222222222'), '',
          'B''s profile was not changed by A');

select * from finish();
rollback;
