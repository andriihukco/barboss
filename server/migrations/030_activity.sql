-- What guests do in the bar, one row per act, written by the server after the database accepted it.
create table public.activity (
  id bigint generated always as identity primary key,
  user_id uuid references public.users (id) on delete cascade,
  kind text not null,
  item text not null default '',
  created_at timestamptz not null default now()
);
create index activity_kind_time on public.activity (kind, created_at);
alter table public.activity enable row level security;

-- Guests and acts, all time and since midnight in Kyiv.
create function public.admin_activity() returns jsonb language plpgsql as $$
declare midnight timestamptz := date_trunc('day', now() at time zone 'Europe/Kyiv') at time zone 'Europe/Kyiv';
begin
  perform public.must_be_admin();
  return jsonb_build_object(
    'guests_all', (select count(distinct user_id) from public.visits),
    'guests_today', (select count(distinct user_id) from public.visits where created_at >= midnight),
    'kinds', coalesce((select jsonb_object_agg(kind, jsonb_build_object('all', n, 'today', t))
      from (select kind, count(*)::int as n, (count(*) filter (where created_at >= midnight))::int as t from public.activity group by kind) k), '{}'::jsonb));
end $$;
