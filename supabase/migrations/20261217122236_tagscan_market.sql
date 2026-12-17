-- Market research: cached search results and a per-user daily limit for paid API calls.
-- Both tables are server-only: RLS on with no policies, no client grants.

create table public.market_cache (
  query_key text primary key,
  listings jsonb not null,
  fetched_at timestamptz not null default now()
);

create table public.api_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('recognize', 'research')),
  day date not null default current_date,
  used integer not null default 1,
  primary key (user_id, kind, day)
);

alter table public.market_cache enable row level security;
alter table public.api_usage enable row level security;
revoke all on public.market_cache, public.api_usage from anon, authenticated;
grant select, insert, update on public.market_cache, public.api_usage to service_role;

-- Counts one call. Returns false once the user reached p_limit today.
create function public.claim_api_call(p_user_id uuid, p_kind text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.api_usage as u (user_id, kind)
  values (p_user_id, p_kind)
  on conflict (user_id, kind, day) do update set used = u.used + 1
  where u.used < p_limit;
  return found;
end;
$$;

revoke all on function public.claim_api_call(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_api_call(uuid, text, integer) to service_role;
