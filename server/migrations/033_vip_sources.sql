-- VIP players (a gem by the name), where players came from, and how long they stay.
alter table public.profiles add column vip boolean not null default false;
-- Where a person came from, decided once when the first session starts. detail is a host name or a campaign name, never a full address.
alter table public.users add column source text not null default '', add column source_detail text not null default '';

-- One row per visit to the hall, written by the server when the connection ends.
create table public.play_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  seconds int not null check (seconds between 0 and 86400),
  created_at timestamptz not null default now()
);
create index play_sessions_user on public.play_sessions (user_id, created_at desc);
alter table public.play_sessions enable row level security;

-- The admin sets a balance. The ledger trigger writes it down as "admin_set_wallet", so every change has a trace.
create function public.admin_set_wallet(id uuid, wallet int) returns int language plpgsql as $$
begin
  perform public.must_be_admin();
  if admin_set_wallet.wallet is null or admin_set_wallet.wallet not between 0 and 10000000 then raise exception 'bad_wallet'; end if;
  update public.profiles set wallet = admin_set_wallet.wallet where user_id = admin_set_wallet.id;
  if not found then raise exception 'no_player'; end if;
  return admin_set_wallet.wallet;
end $$;

create function public.admin_set_vip(id uuid, vip boolean) returns void language plpgsql as $$
begin
  perform public.must_be_admin();
  if admin_set_vip.vip is null then raise exception 'bad_role'; end if;
  update public.profiles set vip = admin_set_vip.vip where user_id = admin_set_vip.id;
  if not found then raise exception 'no_player'; end if;
end $$;

-- Several players at once; adds vip and unvip to the earlier version.
create or replace function public.admin_people_bulk(ids jsonb, action text) returns int language plpgsql as $$
declare list uuid[]; n int := 0; one uuid; me uuid := public.me();
begin
  perform public.must_be_admin();
  if action is null or action not in ('block', 'unblock', 'admin', 'member', 'remove', 'vip', 'unvip') or jsonb_typeof(ids) <> 'array' or jsonb_array_length(ids) > 200 then raise exception 'bad_role'; end if;
  select coalesce(array_agg(distinct x::uuid), '{}') into list from jsonb_array_elements_text(ids) x where x is not null and (me is null or x::uuid <> me);
  if action in ('block', 'unblock') then
    update public.profiles set blocked = (action = 'block') where user_id = any (list); get diagnostics n = row_count;
  elsif action in ('admin', 'member') then
    update public.profiles set is_admin = (action = 'admin') where user_id = any (list); get diagnostics n = row_count;
  elsif action in ('vip', 'unvip') then
    update public.profiles set vip = (action = 'vip') where user_id = any (list); get diagnostics n = row_count;
  else
    for one in select p.user_id from public.profiles p where p.user_id = any (list) and not p.is_admin loop
      n := n + public.admin_remove_users(one);
    end loop;
  end if;
  return n;
end $$;

-- The list of people, now with the gem and the source.
create or replace function public.admin_people(search text, kind text, page int) returns jsonb language plpgsql as $$
declare pattern text := '%' || replace(replace(coalesce(search, ''), '%', ''), '_', '') || '%';
begin
  perform public.must_be_admin();
  return jsonb_build_object(
    'total', (select count(*) from public.profiles p join public.users u on u.id = p.user_id
               where coalesce(p.appearance ->> 'name', '') ilike pattern
                 and case coalesce(kind, 'all') when 'registered' then u.email is not null when 'guest' then u.email is null
                       when 'admin' then p.is_admin when 'blocked' then p.blocked when 'vip' then p.vip else true end),
    'rows', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from (
      select p.user_id id, coalesce(p.appearance ->> 'name', '') as name, p.wallet, p.blocked, p.is_admin, p.vip, (u.email is not null) as registered,
             case when p.invited_by is not null then 'invite' else u.source end as source,
             p.created_at, p.seen_at, (select count(*) from public.visits v where v.user_id = p.user_id) as visits
        from public.profiles p join public.users u on u.id = p.user_id
       where coalesce(p.appearance ->> 'name', '') ilike pattern
         and case coalesce(kind, 'all') when 'registered' then u.email is not null when 'guest' then u.email is null
               when 'admin' then p.is_admin when 'blocked' then p.blocked when 'vip' then p.vip else true end
       order by p.seen_at desc limit 50 offset greatest(page, 0) * 50) r));
end $$;

-- Everything about one player, for the player's own page in the admin.
create function public.admin_player(id uuid) returns jsonb language plpgsql as $$
declare p public.profiles; u public.users; out jsonb;
begin
  perform public.must_be_admin();
  select * into p from public.profiles where user_id = admin_player.id;
  if not found then raise exception 'no_player'; end if;
  select * into u from public.users where users.id = admin_player.id;
  select jsonb_build_object(
    'profile', to_jsonb(p) - 'invite_code' - 'tg_id',
    'email', u.email,
    'source', case when p.invited_by is not null then 'invite' else u.source end, 'source_detail', u.source_detail,
    'invited_by', (select coalesce(i.appearance ->> 'name', '') from public.profiles i where i.user_id = p.invited_by),
    'invited_count', (select count(*) from public.profiles where invited_by = p.user_id),
    'visits', jsonb_build_object(
      'count', (select count(*) from public.visits where user_id = p.user_id),
      'first', (select min(created_at) from public.visits where user_id = p.user_id),
      'last', (select max(created_at) from public.visits where user_id = p.user_id),
      'days', (select count(distinct (created_at at time zone 'Europe/Kyiv')::date) from public.visits where user_id = p.user_id),
      'devices', (select coalesce(jsonb_agg(distinct device), '[]') from public.visits where user_id = p.user_id),
      'recent', (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from (select device, kind, place, first, created_at from public.visits where user_id = p.user_id order by created_at desc limit 15) v)),
    'play', jsonb_build_object(
      'sessions', (select count(*) from public.play_sessions where user_id = p.user_id),
      'total', (select coalesce(sum(seconds), 0) from public.play_sessions where user_id = p.user_id),
      'avg', (select coalesce(round(avg(seconds)), 0) from public.play_sessions where user_id = p.user_id),
      'longest', (select coalesce(max(seconds), 0) from public.play_sessions where user_id = p.user_id),
      'last', (select s.seconds from public.play_sessions s where s.user_id = p.user_id order by s.id desc limit 1),
      'week', (select coalesce(sum(seconds), 0) from public.play_sessions where user_id = p.user_id and created_at > now() - interval '7 days')),
    'money', jsonb_build_object(
      'income', (select coalesce(sum(amount), 0) from public.transactions where user_id = p.user_id and amount > 0 and kind <> 'opening'),
      'spent', (select coalesce(-sum(amount), 0) from public.transactions where user_id = p.user_id and amount < 0),
      'recent', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from (select kind, note, amount, balance, created_at from public.transactions x where x.user_id = p.user_id order by x.id desc limit 30) t)),
    'acts', (select coalesce(jsonb_object_agg(kind, n), '{}') from (select kind, count(*) n from public.activity where user_id = p.user_id group by kind) a)
  ) into out;
  return out;
end $$;

-- Where players come from, and how long each group stays.
create function public.admin_sources() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  return (select coalesce(jsonb_agg(to_jsonb(r) order by r.players desc), '[]') from (
    select coalesce(nullif(case when p.invited_by is not null then 'invite' else u.source end, ''), 'unknown') as source,
           count(*) as players,
           count(*) filter (where u.email is not null) as registered,
           count(*) filter (where (select count(*) from public.visits v where v.user_id = p.user_id) > 1) as returning,
           coalesce(round(avg(ps.avg)), 0) as avg_seconds
      from public.profiles p join public.users u on u.id = p.user_id
      left join lateral (select avg(s.seconds) as avg from public.play_sessions s where s.user_id = p.user_id) ps on true
     group by 1) r);
end $$;
