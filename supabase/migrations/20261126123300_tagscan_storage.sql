-- Storage for scan photos.
--
-- Private bucket. The app resizes every photo to max 1600 px and re-encodes it
-- as JPEG (quality 0.75, about 300-600 KB) before upload, so only JPEG is accepted.
--
-- Per-photo size limit (configurable):
--   update storage.buckets set file_size_limit = 2097152 where id = 'scan-photos';
-- Photos-per-scan limit: private.settings.max_photos_per_scan (checked in claim_scan).
-- Daily upload limit: 200 photos per user per rolling 24 h (in the upload policy below;
-- changing it needs a migration that recreates that policy).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scan-photos', 'scan-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Helper for the upload policy below. SECURITY DEFINER so it can count without
-- re-entering storage.objects RLS. It takes no arguments and only counts the
-- caller's own folder, so it cannot be used to probe other users.
-- Lives in its own schema (not exposed to the Data API) that holds nothing else.
create schema if not exists rls_helpers;
revoke all on schema rls_helpers from public;
grant usage on schema rls_helpers to authenticated;

create function rls_helpers.my_recent_scan_photo_uploads()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from storage.objects as o
   where o.bucket_id = 'scan-photos'
     -- Range on the caller's folder {uid}/... ('0' is the byte after '/'), so the
     -- (bucket_id, name COLLATE "C") index is used instead of scanning the bucket.
     and o.name collate "C" >= (select auth.uid())::text || '/'
     and o.name collate "C" <  (select auth.uid())::text || '0'
     and o.created_at > now() - interval '24 hours';
$$;
revoke execute on function rls_helpers.my_recent_scan_photo_uploads() from public, anon;
grant execute on function rls_helpers.my_recent_scan_photo_uploads() to authenticated;

-- Upload only into  {user_id}/{client_ref}/{photo_id}.jpg
-- The folder and file name rules match what claim_scan() accepts, so no file can
-- be uploaded that a scan could never use.
create policy "Users can upload scan photos to their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'scan-photos'
    -- {user_id}/{client_ref}/{file}: exactly two folders, the first is the caller
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = (select auth.uid())::text
    -- client_ref: same format as public.scans.client_ref
    and (storage.foldername(name))[2] ~ '^[A-Za-z0-9_-]{8,64}$'
    -- file: {photo_id}.jpg, lowercase extension
    and storage.filename(name) ~ '^[A-Za-z0-9_-]{1,64}\.jpg$'
    -- daily upload limit: fewer than 200 photos uploaded in the last 24 h
    -- (the new file is not counted yet, so the 200th upload is the last one allowed).
    -- Counted by a helper function: a subquery on storage.objects inside a policy
    -- on storage.objects would recurse (Postgres error 42P17).
    and rls_helpers.my_recent_scan_photo_uploads() < 200
  );

-- Read own photos (needed for download and for creating signed URLs).
create policy "Users can read their own scan photos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'scan-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Deliberately no UPDATE policy (no upsert / overwrite) and no DELETE policy.
-- Photos are removed only by Edge Functions (purge-deleted, delete-account)
-- with the service key through the Storage API.
