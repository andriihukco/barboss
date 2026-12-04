-- Who came in, on what device, and whether this address has been seen before. The address is kept only as a salted hash.
create table public.visits (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  ip_hash text not null,
  device text not null,
  kind text not null,
  place text not null default '',
  first boolean not null,
  created_at timestamptz not null default now()
);
create index visits_user on public.visits (user_id, created_at desc);
create index visits_ip on public.visits (ip_hash);
create index visits_at on public.visits (created_at desc);
alter table public.visits enable row level security;

create function public.admin_visits() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  return (select coalesce(jsonb_agg(to_jsonb(v) order by v.created_at desc), '[]') from (
    select vi.id, coalesce(p.appearance ->> 'name', '') as name, vi.device, vi.kind, vi.place, vi.first, vi.created_at,
      (select count(distinct x.user_id) from public.visits x where x.ip_hash = vi.ip_hash) as players_on_ip
    from public.visits vi left join public.profiles p on p.user_id = vi.user_id
    order by vi.created_at desc limit 100) v);
end $$;
