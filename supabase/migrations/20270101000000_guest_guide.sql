begin;

-- Keep these independent of the bookings table, which calendar sync replaces.
create table public.guide_stays (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  arrival timestamp not null,
  departure timestamp not null,
  starts_at timestamptz generated always as (arrival at time zone 'Atlantic/Canary') stored,
  ends_at timestamptz generated always as (departure at time zone 'Atlantic/Canary') stored,
  revoked boolean not null default false,
  check (starts_at < ends_at),
  exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&) where (not revoked)
);

create table public.guide_sessions (
  token_hash text primary key,
  stay_id uuid references public.guide_stays on delete cascade,
  owner_id uuid references auth.users on delete cascade,
  expires_at timestamptz not null,
  check (num_nonnulls(stay_id, owner_id) = 1)
);

create table public.guide_attempts (
  bucket text primary key,
  attempts integer not null,
  reset_at timestamptz not null
);

alter table public.guide_stays enable row level security;
alter table public.guide_sessions enable row level security;
alter table public.guide_attempts enable row level security;

revoke all on public.guide_stays, public.guide_sessions, public.guide_attempts from public, anon, authenticated;
grant select, insert, update on public.guide_stays to service_role;
grant select, insert, delete on public.guide_sessions, public.guide_attempts to service_role;
grant update on public.guide_attempts to service_role;

-- Atomic across Vercel instances. Keep short-lived counters and sessions bounded.
create function public.guide_allow_attempt(p_bucket text, p_limit integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  allowed boolean;
begin
  delete from public.guide_attempts where reset_at < now() - interval '1 hour';
  delete from public.guide_sessions where expires_at <= now();
  insert into public.guide_attempts as a (bucket, attempts, reset_at)
    values (p_bucket, 1, now() + interval '10 minutes')
  on conflict (bucket) do update set
    attempts = case when a.reset_at <= now() then 1 else a.attempts + 1 end,
    reset_at = case when a.reset_at <= now() then excluded.reset_at else a.reset_at end
  returning attempts <= p_limit into allowed;
  return allowed;
end;
$$;
revoke all on function public.guide_allow_attempt(text, integer) from public, anon, authenticated;
grant execute on function public.guide_allow_attempt(text, integer) to service_role;

commit;
