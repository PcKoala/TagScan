-- Storage bucket configuration and storage.objects policies for scan photos.
--
-- These tests write storage.objects rows with SQL to exercise the RLS policies.
-- Bucket size and MIME limits are enforced by the Storage API, not by SQL, so
-- they are checked here as configuration and on a device (docs/DATABASE.md).
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email) values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local'),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local');

-- ── Bucket configuration ────────────────────────────────────────────────────
select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'scan-photos'$$,
  $$values (false, 2097152::bigint, array['image/jpeg']::text[])$$,
  'scan-photos is private, 2 MB, JPEG only');

-- Fixtures: B's photo, and a second bucket to test bucket scoping.
insert into storage.objects (bucket_id, name)
values ('scan-photos', '22222222-2222-4222-8222-222222222222/scn_b1_ref/photo_1.jpg');
insert into storage.buckets (id, name, public) values ('tmp-other-bucket', 'tmp-other-bucket', false);

-- ── Signed in as A ──────────────────────────────────────────────────────────
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';
set local role authenticated;

select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('scan-photos', '11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_1.jpg')$$,
  'A can upload into her own {user_id}/{client_ref}/ folder');

select throws_ok(
  format($$insert into storage.objects (bucket_id, name) values ('scan-photos', %L)$$, path),
  '42501', null, format('A cannot upload: %s', label))
  from (values
    ('22222222-2222-4222-8222-222222222222/scn_a1_ref/photo_2.jpg', 'into another user''s folder'),
    ('11111111-1111-4111-8111-111111111111/photo_2.jpg',            'without a client_ref folder'),
    ('11111111-1111-4111-8111-111111111111/scn_a1_ref/x/photo.jpg', 'into a nested folder'),
    ('11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_2.png', 'a non-.jpg file'),
    ('11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_2.JPG', 'an uppercase .JPG extension'),
    ('11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_2',     'a file without extension'),
    ('11111111-1111-4111-8111-111111111111/scn_a1_ref/.jpg',        'an empty file name'),
    ('11111111-1111-4111-8111-111111111111/scn_a1_ref/ph oto.jpg',  'a space in the file name'),
    ('11111111-1111-4111-8111-111111111111/../photo_2.jpg',         'a ".." folder'),
    ('11111111-1111-4111-8111-111111111111/short/photo_2.jpg',      'a client_ref folder shorter than 8 characters'),
    ('11111111-1111-4111-8111-111111111111/scn a1 ref/photo_2.jpg', 'a client_ref folder with spaces'),
    ('11111111-1111-4111-8111-111111111111/' || repeat('a', 65) || '/photo_2.jpg', 'a client_ref folder longer than 64 characters'),
    ('11111111-1111-4111-8111-111111111111/scn_a1_ref/' || repeat('a', 65) || '.jpg', 'a file name longer than 64 characters')
  ) as t(path, label);

select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('tmp-other-bucket', '11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_1.jpg')$$,
  '42501', null, 'A cannot upload into another bucket');

select is(
  (select count(*)::int from storage.objects where bucket_id = 'scan-photos'),
  1, 'A sees only her own photo, not B''s');

-- No UPDATE / DELETE policy: attempts must not change anything.
-- (They may raise or affect 0 rows depending on table grants; both are safe.)
do $$
begin
  begin
    update storage.objects set name = '11111111-1111-4111-8111-111111111111/scn_a1_ref/renamed.jpg'
     where name = '11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_1.jpg';
  exception when others then null;
  end;
  begin
    delete from storage.objects where bucket_id = 'scan-photos';
  exception when others then null;
  end;
end;
$$;

reset role;

select is(
  (select count(*)::int from storage.objects
    where bucket_id = 'scan-photos'
      and name in ('11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_1.jpg',
                   '22222222-2222-4222-8222-222222222222/scn_b1_ref/photo_1.jpg')),
  2, 'clients cannot rename (overwrite) or delete photos');

-- ── Daily upload limit: 200 photos per user per rolling 24 h ───────────────
-- A has 1 photo from today. Add 198 more from today (→ 199) and 50 older than
-- 24 h, which must not count. Fixtures are inserted as postgres (no RLS).
insert into storage.objects (bucket_id, name, created_at)
select 'scan-photos', '11111111-1111-4111-8111-111111111111/scn_limit_ref/fill_' || i || '.jpg', now()
  from generate_series(1, 198) as i;
insert into storage.objects (bucket_id, name, created_at)
select 'scan-photos', '11111111-1111-4111-8111-111111111111/scn_old_ref1/old_' || i || '.jpg', now() - interval '25 hours'
  from generate_series(1, 50) as i;

set local role authenticated;   -- still signed in as A
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('scan-photos', '11111111-1111-4111-8111-111111111111/scn_limit_ref/photo_200.jpg')$$,
  'the 200th upload within 24 h is allowed (uploads older than 24 h do not count)');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('scan-photos', '11111111-1111-4111-8111-111111111111/scn_limit_ref/photo_201.jpg')$$,
  '42501', null, 'the 201st upload within 24 h is refused');
reset role;

-- The limit is per user: B can still upload.
set local request.jwt.claims to '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}';
set local role authenticated;
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('scan-photos', '22222222-2222-4222-8222-222222222222/scn_b2_ref/photo_1.jpg')$$,
  'A reaching the limit does not affect B');
reset role;

-- ── Signed in as B: cannot read A's photo ───────────────────────────────────
set local request.jwt.claims to '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}';
set local role authenticated;
select is(
  (select count(*)::int from storage.objects
    where name = '11111111-1111-4111-8111-111111111111/scn_a1_ref/photo_1.jpg'),
  0, 'B cannot see A''s photo (so cannot sign a URL for it)');
reset role;

-- ── anon (no session) sees nothing ──────────────────────────────────────────
-- Depending on the project's grants, anon either has no SELECT privilege on
-- storage.objects ("permission denied") or has it but no matching policy (0 rows).
-- Both mean access is denied, so both pass.
set local request.jwt.claims to '{"role": "anon"}';   -- no user id
set local role anon;
do $$
declare
  v_visible integer;
begin
  begin
    select count(*) into v_visible from storage.objects where bucket_id = 'scan-photos';
  exception when insufficient_privilege then
    v_visible := 0;
  end;
  perform set_config('tagscan_test.anon_visible_photos', v_visible::text, true);
end;
$$;
reset role;
select is(current_setting('tagscan_test.anon_visible_photos')::int, 0,
          'anon sees no scan photos (no grant, or no matching policy)');

set local role anon;
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('scan-photos', '11111111-1111-4111-8111-111111111111/scn_a1_ref/anon.jpg')$$,
  '42501', null, 'anon cannot upload');
reset role;

select * from finish();
rollback;
