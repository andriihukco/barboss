-- More ways to gain and lose aura, the numbers behind levels and achievements, the list of past guests, and any name set by the admin.

-- Each aura change the game server awarded: the server decides the act and the amount, this keeps the daily count.
create table public.aura_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null,
  delta int not null,
  at timestamptz not null default now()
);
create index aura_log_user on public.aura_log (user_id, kind, at);
alter table public.aura_log enable row level security;
create index if not exists activity_user_kind on public.activity (user_id, kind);

/* Called only by the game server (not in the player's list of functions). Aura never goes below zero; an act past its daily cap changes nothing. */
create function public.aura_event(uid uuid, kind text, delta int, cap int) returns jsonb language plpgsql as $$
declare before int; total int;
begin
  select p.aura into before from public.profiles p where p.user_id = uid for update;
  if before is null then return jsonb_build_object('aura', 0, 'delta', 0); end if;
  if delta = 0 or (select count(*) from public.aura_log a where a.user_id = uid and a.kind = aura_event.kind and a.at > now() - interval '24 hours') >= cap then
    return jsonb_build_object('aura', before, 'delta', 0);
  end if;
  update public.profiles p set aura = greatest(0, p.aura + delta) where p.user_id = uid returning p.aura into total;
  insert into public.aura_log (user_id, kind, delta) values (uid, aura_event.kind, total - before);
  return jsonb_build_object('aura', total, 'delta', total - before);
end $$;

/* Everything levels, badges and achievements are worked out from. Public numbers only: no money, no age. */
create function public.player_stats(uid uuid) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'acts', coalesce((select jsonb_object_agg(k.kind, k.n) from (select a.kind, count(*)::int n from public.activity a where a.user_id = uid group by a.kind) k), '{}'::jsonb),
    'days', (select count(distinct (v.created_at at time zone 'Europe/Kyiv')::date)::int from public.visits v where v.user_id = uid),
    'visits', (select count(*)::int from public.visits v where v.user_id = uid),
    'friends', (select count(*)::int from public.friends f where (f.asker = uid or f.target = uid) and f.accepted_at is not null),
    'invited', (select count(*)::int from public.profiles f where f.invited_by = uid),
    'given', (select count(*)::int from public.aura_gifts g where g.giver = uid),
    'wins', coalesce((select jsonb_object_agg(s.game, s.best) from public.scores s where s.user_id = uid), '{}'::jsonb),
    'glasses', (select count(*)::int from public.glasses_back g where g.user_id = uid and g.place = 'tray'),
    'butts', (select count(*)::int from public.butts b where b.user_id = uid and b.place = 'bin'),
    'reviewed', exists (select 1 from public.guestbook b where b.user_id = uid),
    'room', exists (select 1 from public.rooms r where r.owner = uid),
    'owned', coalesce(array_length(p.owned, 1), 0),
    'aura', p.aura, 'since', p.created_at, 'vip', p.vip, 'admin', p.is_admin)
  from public.profiles p where p.user_id = uid
$$;

/* Who came to the bar in the last 30 days, a row per guest and day (Kyiv time), newest first. Only players with a name, never blocked ones. */
create function public.recent_guests() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('day', g.d, 'nick', p.nick, 'aura', p.aura, 'vip', p.vip, 'at', g.at, 'look', p.appearance) order by g.d desc, g.at desc), '[]'::jsonb)
  from (select (v.created_at at time zone 'Europe/Kyiv')::date d, v.user_id, max(v.created_at) at from public.visits v
        where v.created_at > now() - interval '30 days' group by 1, 2 order by 1 desc, 3 desc limit 600) g
  join public.profiles p on p.user_id = g.user_id
  where p.nick is not null and not p.blocked
$$;

/* The admin gives any name from 1 to 24 characters, with no waiting time: "A", "M", "J". Names stay unique, whatever the letter case. */
create function public.admin_set_nick(id uuid, nick text) returns text language plpgsql as $$
declare n text := btrim(coalesce(nick, ''));
begin
  perform public.must_be_admin();
  if char_length(n) < 1 or char_length(n) > 24 or n ~ '[[:cntrl:]]' then raise exception 'bad_nick'; end if;
  update public.profiles w set nick = n,
    appearance = case when w.appearance is null then null else w.appearance || jsonb_build_object('name', n) end
  where w.user_id = admin_set_nick.id;
  if not found then raise exception 'no_player'; end if;
  return n;
exception when unique_violation then raise exception 'nick_taken';
end $$;
