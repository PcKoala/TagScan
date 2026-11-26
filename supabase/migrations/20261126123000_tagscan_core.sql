-- TagScan core schema: settings, profiles, scans.
--
-- Access model (see docs/DATABASE.md):
--   * Clients (role `authenticated`, including anonymous users) can READ their own
--     rows and UPDATE only: scans.saved, scans.deleted_at and profile preferences.
--   * Everything else (creating scans, item details, identity, result, status,
--     lease, purge) is written by Edge Functions through `service_role`.
--   * `anon` (no session) gets nothing.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

-- ── Settings (configurable limits, single row) ──────────────────────────────
-- Change a limit with:  update private.settings set daily_new_scan_limit = 50;
-- The per-photo size limit is enforced by the Storage bucket instead
-- (storage.buckets.file_size_limit, see the storage migration).
create table private.settings (
  id                    boolean primary key default true check (id),  -- exactly one row
  daily_new_scan_limit  integer not null default 30 check (daily_new_scan_limit > 0),
  max_reruns_per_scan   integer not null default 10 check (max_reruns_per_scan >= 0),
  max_photos_per_scan   integer not null default 6  check (max_photos_per_scan between 1 and 20),
  lease_seconds         integer not null default 90 check (lease_seconds between 10 and 600),
  purge_after_days      integer not null default 30 check (purge_after_days >= 1)
);
insert into private.settings default values;

revoke all on table private.settings from public, anon, authenticated;
grant select on table private.settings to service_role;

-- ── Profiles ────────────────────────────────────────────────────────────────
create table public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  display_name          text not null default '' check (char_length(display_name) <= 60),
  -- null = "ask every time" (the app's 'ask')
  default_category      text check (default_category in ('electronics', 'vehicles', 'other')),
  notifications_enabled boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- ── Scans ───────────────────────────────────────────────────────────────────
create table public.scans (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  -- ScanDraft.id from the app. One draft = one row; re-runs reuse it.
  client_ref       text not null check (client_ref ~ '^[A-Za-z0-9_-]{8,64}$'),

  -- What the user entered (ItemSubmission). Written only by claim_scan().
  category_id      text not null check (category_id in ('electronics', 'vehicles', 'other')),
  description      text not null default '' check (char_length(description) <= 2000),
  model            text check (char_length(model) <= 120),
  year             smallint check (year between 1900 and 2100),
  defects          text not null check (char_length(btrim(defects)) between 1 and 2000),
  extras           jsonb not null default '{}'
                     check (jsonb_typeof(extras) = 'object' and pg_column_size(extras) <= 4096),
  -- Storage paths: {user_id}/{client_ref}/{photo_id}.jpg. First = main photo.
  -- The configurable maximum lives in private.settings; 20 is only a sanity ceiling.
  photo_paths      text[] not null check (cardinality(photo_paths) between 1 and 20),

  -- What the server produced. Same shapes as ProductIdentity / PriceResult (src/domain/scan.ts).
  status           text not null check (status in ('processing', 'completed', 'failed', 'cancelled')),
  identity         jsonb check (identity is null or jsonb_typeof(identity) = 'object'),
  result           jsonb check (result is null or jsonb_typeof(result) = 'object'),
  error_code       text check (error_code in ('timeout', 'provider_error', 'invalid_input', 'internal')),
  request_id       text not null check (request_id ~ '^[A-Za-z0-9_-]{8,64}$'),  -- latest analysis request
  lease_expires_at timestamptz,                                                -- only while processing
  analysis_count   integer not null default 1 check (analysis_count >= 1),     -- 1 + re-runs

  -- What the user controls.
  saved            boolean not null default false,
  deleted_at       timestamptz,

  -- Same rule as the app's fingerprint(): name | model | year | defects.
  fingerprint      text generated always as (md5(
                     lower(btrim(coalesce(identity ->> 'name', ''))) || '|' ||
                     lower(btrim(coalesce(identity ->> 'model', model, ''))) || '|' ||
                     coalesce(year::text, '') || '|' ||
                     lower(btrim(defects)))) stored,

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint scans_client_ref_key        unique (user_id, client_ref),
  constraint scans_completed_has_result  check (status <> 'completed' or result is not null),
  constraint scans_saved_needs_result    check (not saved or result is not null),
  constraint scans_lease_only_processing check ((status = 'processing') = (lease_expires_at is not null)),
  constraint scans_failed_has_code       check ((status = 'failed') = (error_code is not null)),
  -- Never invent marketplace URLs: a simulated listing must not carry one.
  constraint scans_no_simulated_urls     check (result is null or not jsonb_path_exists(
                                           result, '$.listings[*] ? (@.simulated == true && exists(@.url))'))
);
alter table public.scans enable row level security;

-- History / Home (newest first) and the daily new-scan count in claim_scan().
-- Also serves the RLS predicate user_id = auth.uid().
create index scans_user_created_idx on public.scans (user_id, created_at desc);

-- "Already saved" guard, race-proof.
create unique index scans_user_saved_fingerprint_key on public.scans (user_id, fingerprint)
  where saved and deleted_at is null;

-- Purge job: soft-deleted rows, and abandoned rows that never got a price.
create index scans_deleted_at_idx on public.scans (deleted_at) where deleted_at is not null;
create index scans_unpriced_updated_idx on public.scans (updated_at) where result is null;

-- ── Descriptions (shown in the Supabase dashboard) ──────────────────────────
comment on table private.settings is
  'TagScan usage limits and retention. Single row; edit to change limits without a code release.';
comment on table public.profiles is
  'One row per auth user (anonymous included). Preferences from the Profile screen. Email lives in auth.users.';
comment on table public.scans is
  'One row per scan draft (ScanRecord). Written by the analyze-scan Edge Function; clients may only change saved and deleted_at.';
comment on column public.scans.client_ref is 'ScanDraft.id from the app. Unique per user, so retries never create duplicates.';
comment on column public.scans.photo_paths is 'Storage paths in bucket scan-photos: {user_id}/{client_ref}/{photo_id}.jpg. First = main photo.';
comment on column public.scans.status is 'State of the latest analysis: processing | completed | failed | cancelled.';
comment on column public.scans.identity is 'ProductIdentity JSON (src/domain/scan.ts). Server-written.';
comment on column public.scans.result is 'PriceResult JSON (src/domain/scan.ts), the last good price. Null = never priced, hidden from History.';
comment on column public.scans.request_id is 'Id of the analysis request that owns the row. Makes retries idempotent and discards late results.';
comment on column public.scans.lease_expires_at is 'Set only while processing. Once past, the analysis counts as timed out and may be taken over.';
comment on column public.scans.analysis_count is 'Number of analyses (1 + re-runs). Re-runs are capped by private.settings.max_reruns_per_scan.';
comment on column public.scans.deleted_at is 'Soft delete (History swipe). Null = visible. Purged permanently after private.settings.purge_after_days.';
comment on column public.scans.fingerprint is 'Hash of name | model | year | defects. One saved copy per item (scans_user_saved_fingerprint_key).';

-- ── Triggers ────────────────────────────────────────────────────────────────
create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create function private.scans_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  -- Clients only switch deleted_at on or off; the server clock sets the time,
  -- and an existing deletion time is never moved.
  if new.deleted_at is not null then
    new.deleted_at := coalesce(old.deleted_at, now());
  end if;
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function private.touch_updated_at();

create trigger scans_before_update
  before update on public.scans
  for each row execute function private.scans_before_update();

-- One profile per auth user (anonymous users included). Linking an identity
-- later keeps the same auth.users id, so the profile and scans stay attached.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

revoke execute on all functions in schema private from public, anon, authenticated;

-- ── Grants (new tables are not exposed automatically; start from zero) ─────
revoke all on table public.profiles, public.scans from public, anon, authenticated;

grant select, insert, update, delete on table public.profiles, public.scans to service_role;

grant select on table public.profiles, public.scans to authenticated;
grant update (display_name, default_category, notifications_enabled) on table public.profiles to authenticated;
grant update (saved, deleted_at) on table public.scans to authenticated;
-- No INSERT or DELETE for clients on any table.
