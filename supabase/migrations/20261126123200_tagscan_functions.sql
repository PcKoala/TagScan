-- TagScan database functions.
--
--   scan_stats()            client (authenticated), RLS applies
--   claim_scan(...)         service_role only (analyze-scan Edge Function)
--   finish_scan(...)        service_role only (analyze-scan Edge Function)
--   list_purgeable_scans()  service_role only (purge-deleted Edge Function)
--   purge_scans(...)        service_role only (purge-deleted Edge Function): deletes rows, returns photo paths
--
-- All are SECURITY INVOKER with an empty search_path. The service_role
-- functions trust p_user_id: the Edge Function must take it from the verified JWT,
-- never from the request body.

-- ── Home stats ──────────────────────────────────────────────────────────────
create function public.scan_stats()
returns table (total_scans bigint, saved_items bigint, recent_scans bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*),
         count(*) filter (where saved),
         count(*) filter (where created_at > now() - interval '30 days')
    from public.scans
   where user_id = (select auth.uid())
     and deleted_at is null
     and result is not null;
$$;

-- ── Claim a scan for analysis ───────────────────────────────────────────────
-- Creates the scan, or takes over an existing one that is not being analyzed
-- (or whose lease expired). Exactly one concurrent request can win.
--
-- Outcomes:
--   claimed       this request now owns the row (status = processing)
--   same_request  this request id already owns / owned the row: nothing changed
--   rate_limited  daily new-scan limit reached
--   invalid_input client_ref is malformed, or photo paths are missing, too many, or outside the caller's folder
--   busy          another request is processing, the scan is deleted, or the re-run limit is reached
create function public.claim_scan(
  p_user_id     uuid,
  p_client_ref  text,
  p_request_id  text,
  p_category_id text,
  p_description text,
  p_model       text,
  p_year        smallint,
  p_defects     text,
  p_extras      jsonb,
  p_photo_paths text[]
)
returns table (outcome text, scan_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cfg    private.settings%rowtype;
  v_scan   public.scans%rowtype;
  v_prefix text := p_user_id::text || '/' || p_client_ref || '/';
  v_exists boolean;
  v_same   boolean := false;
begin
  select * into v_cfg from private.settings;

  -- client_ref: same format as the public.scans.client_ref check, so a bad value
  -- returns invalid_input instead of raising a check violation (23514).
  -- Photo paths: 1..max, unique, each exactly {user_id}/{client_ref}/{photo_id}.jpg
  if p_client_ref is null
     or p_client_ref !~ '^[A-Za-z0-9_-]{8,64}$'
     or p_photo_paths is null
     or cardinality(p_photo_paths) < 1
     or cardinality(p_photo_paths) > v_cfg.max_photos_per_scan
     or (select count(distinct p) from unnest(p_photo_paths) as p) <> cardinality(p_photo_paths)
     or exists (
       select 1
         from unnest(p_photo_paths) as p(path)
        where p.path is null
           or left(p.path, length(v_prefix)) <> v_prefix
           or substr(p.path, length(v_prefix) + 1) !~ '^[A-Za-z0-9_-]{1,64}\.jpg$'
     ) then
    return query select 'invalid_input'::text, null::uuid;
    return;
  end if;

  -- Lock the existing row (if any) so the checks below cannot race.
  select * into v_scan
    from public.scans
   where user_id = p_user_id and client_ref = p_client_ref
     for update;
  v_exists := found;

  -- The same request again (network retry, double tap): report it, change nothing.
  if v_exists and v_scan.request_id = p_request_id then
    return query select 'same_request'::text, v_scan.id;
    return;
  end if;

  -- New scans count against the daily limit.
  if not v_exists and (
       select count(*)
         from public.scans
        where user_id = p_user_id
          and created_at > now() - interval '1 day'
     ) >= v_cfg.daily_new_scan_limit then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;

  -- A plain retry (unchanged input) keeps the previous result while it runs.
  -- Changed input clears it, so a result always describes the stored input.
  if v_exists then
    v_same := (v_scan.category_id, v_scan.description, v_scan.model, v_scan.year,
               v_scan.defects, v_scan.extras, v_scan.photo_paths)
              is not distinct from
              (p_category_id, coalesce(p_description, ''), p_model, p_year,
               p_defects, coalesce(p_extras, '{}'::jsonb), p_photo_paths);
  end if;

  insert into public.scans as s (
    user_id, client_ref, category_id, description, model, year, defects, extras,
    photo_paths, status, request_id, lease_expires_at)
  values (
    p_user_id, p_client_ref, p_category_id, coalesce(p_description, ''), p_model, p_year,
    p_defects, coalesce(p_extras, '{}'::jsonb), p_photo_paths,
    'processing', p_request_id, now() + make_interval(secs => v_cfg.lease_seconds))
  on conflict (user_id, client_ref) do update set
    category_id      = excluded.category_id,
    description      = excluded.description,
    model            = excluded.model,
    year             = excluded.year,
    defects          = excluded.defects,
    extras           = excluded.extras,
    photo_paths      = excluded.photo_paths,
    identity         = case when v_same then s.identity end,
    result           = case when v_same then s.result end,
    saved            = s.saved and v_same,
    status           = 'processing',
    error_code       = null,
    request_id       = excluded.request_id,
    lease_expires_at = excluded.lease_expires_at,
    analysis_count   = s.analysis_count + 1
  where s.deleted_at is null
    and (s.status <> 'processing' or s.lease_expires_at < now())  -- expired lease = take over
    and s.analysis_count - 1 < v_cfg.max_reruns_per_scan           -- re-runs so far
  returning * into v_scan;

  if found then
    return query select 'claimed'::text, v_scan.id;
  else
    return query select 'busy'::text, null::uuid;
  end if;
end;
$$;

-- ── Finish an analysis ──────────────────────────────────────────────────────
-- Applies only if p_request_id still owns the row and it is still processing,
-- so a late, superseded or cancelled run can never overwrite anything.
-- Returns true if the row was updated.
create function public.finish_scan(
  p_user_id    uuid,
  p_client_ref text,
  p_request_id text,
  p_status     text,            -- 'completed' | 'failed' | 'cancelled'
  p_identity   jsonb default null,
  p_result     jsonb default null,
  p_error_code text  default null
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_status is null or p_status not in ('completed', 'failed', 'cancelled') then
    raise exception 'finish_scan: invalid status %', p_status using errcode = '22023';
  end if;

  update public.scans
     set status           = p_status,
         identity         = case when p_status = 'completed' then p_identity else identity end,
         result           = case when p_status = 'completed' then p_result   else result   end,
         error_code       = case when p_status = 'failed'    then p_error_code end,
         lease_expires_at = null
   where user_id    = p_user_id
     and client_ref = p_client_ref
     and request_id = p_request_id
     and status     = 'processing';

  return found;
end;
$$;

-- ── Retention purge ─────────────────────────────────────────────────────────
-- Purgeable = soft-deleted longer than purge_after_days, or never priced
-- (failed / cancelled / abandoned) and untouched for purge_after_days.
--
-- Order (rows first, then files):
--   1. list_purgeable_scans()  → candidate ids
--   2. purge_scans(ids)        → deletes the rows that are STILL purgeable and
--                                returns their photo paths
--   3. Edge Function removes exactly those paths through the Storage API.
-- A row that was restored in between is not deleted, so its photos are kept.
-- If step 3 fails, the files are orphans (no row points to them) and the
-- orphan clean-up removes them on a later run.
create function private.is_purgeable(
  p_deleted_at       timestamptz,
  p_result           jsonb,
  p_status           text,
  p_lease_expires_at timestamptz,
  p_updated_at       timestamptz,
  p_cutoff           timestamptz
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_deleted_at is not null and p_deleted_at < p_cutoff)
      or (p_result is null
          and (p_status <> 'processing' or p_lease_expires_at < p_cutoff)
          and p_updated_at < p_cutoff);
$$;

create function public.list_purgeable_scans(p_limit integer default 100)
returns table (scan_id uuid, photo_paths text[])
language sql
stable
security invoker
set search_path = ''
as $$
  with cfg as (
    select now() - make_interval(days => purge_after_days) as cutoff from private.settings
  )
  select s.id, s.photo_paths
    from public.scans s, cfg
   where private.is_purgeable(s.deleted_at, s.result, s.status, s.lease_expires_at, s.updated_at, cfg.cutoff)
   order by coalesce(s.deleted_at, s.updated_at)
   limit greatest(1, least(p_limit, 1000));
$$;

-- Deletes only rows that are still purgeable (re-checked) and returns the
-- photo paths of exactly those rows, for the Storage clean-up.
create function public.purge_scans(p_scan_ids uuid[])
returns table (scan_id uuid, photo_paths text[])
language sql
volatile
security invoker
set search_path = ''
as $$
  delete from public.scans as s
   using (select now() - make_interval(days => purge_after_days) as cutoff from private.settings) as cfg
   where s.id = any (p_scan_ids)
     and private.is_purgeable(s.deleted_at, s.result, s.status, s.lease_expires_at, s.updated_at, cfg.cutoff)
  returning s.id, s.photo_paths;
$$;

-- ── Execute privileges ──────────────────────────────────────────────────────
revoke execute on function public.scan_stats() from public, anon;
grant  execute on function public.scan_stats() to authenticated;

revoke execute on function
  public.claim_scan(uuid, text, text, text, text, text, smallint, text, jsonb, text[]),
  public.finish_scan(uuid, text, text, text, jsonb, jsonb, text),
  public.list_purgeable_scans(integer),
  public.purge_scans(uuid[])
  from public, anon, authenticated;

grant execute on function
  public.claim_scan(uuid, text, text, text, text, text, smallint, text, jsonb, text[]),
  public.finish_scan(uuid, text, text, text, jsonb, jsonb, text),
  public.list_purgeable_scans(integer),
  public.purge_scans(uuid[])
  to service_role;

revoke execute on function private.is_purgeable(timestamptz, jsonb, text, timestamptz, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function private.is_purgeable(timestamptz, jsonb, text, timestamptz, timestamptz, timestamptz)
  to service_role;
