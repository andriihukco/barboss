-- Friends: one player asks, the other accepts. A refused request stays quietly pending on the asker's side,
-- so asking again sends nothing new. Either side can end a friendship.
create table public.friends (
  asker uuid not null references public.users (id) on delete cascade,
  target uuid not null references public.users (id) on delete cascade,
  accepted_at timestamptz,
  declined boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (asker, target),
  check (asker <> target)
);
create index friends_target on public.friends (target);
alter table public.friends enable row level security;

-- How two players stand: 'yes' friends, 'out' I asked, 'in' they asked me, 'none'.
create function public.friend_state(a uuid, b uuid) returns text language sql stable as $$
  select coalesce((
    select case when f.accepted_at is not null then 'yes' when f.asker = a then 'out' when f.declined then 'none' else 'in' end
    from public.friends f where (f.asker = a and f.target = b) or (f.asker = b and f.target = a)
    order by f.accepted_at is not null desc limit 1), 'none')
$$;

create function public.friend_ask(target uuid) returns jsonb language plpgsql as $$
declare back public.friends;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  if target = public.me() then raise exception 'friend_self'; end if;
  if not exists (select 1 from public.profiles where user_id = friend_ask.target and not blocked) then raise exception 'gone'; end if;
  -- They asked first: asking back is accepting.
  select * into back from public.friends f where f.asker = friend_ask.target and f.target = public.me() for update;
  if found then
    update public.friends f set accepted_at = coalesce(f.accepted_at, now()), declined = false where f.asker = friend_ask.target and f.target = public.me();
    return jsonb_build_object('state', 'yes', 'news', back.accepted_at is null);
  end if;
  if exists (select 1 from public.friends f where f.asker = public.me() and f.target = friend_ask.target) then
    return jsonb_build_object('state', public.friend_state(public.me(), friend_ask.target), 'news', false);
  end if;
  if (select count(*) from public.friends f where f.asker = public.me() and f.accepted_at is null and f.created_at > now() - interval '24 hours') >= 20 then raise exception 'friend_limit'; end if;
  if (select count(*) from public.friends f where public.me() in (f.asker, f.target)) >= 300 then raise exception 'friend_full'; end if;
  insert into public.friends (asker, target) values (public.me(), friend_ask.target);
  return jsonb_build_object('state', 'out', 'news', true);
end $$;

create function public.friend_answer(other uuid, yes boolean) returns jsonb language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  update public.friends f set accepted_at = case when yes then now() end, declined = not yes
    where f.asker = friend_answer.other and f.target = public.me() and f.accepted_at is null and not f.declined;
  if not found then raise exception 'friend_gone'; end if;
  return public.my_friends();
end $$;

create function public.friend_remove(other uuid) returns jsonb language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  -- Ends a friendship or takes back my own request. A request to me is answered with friend_answer instead.
  delete from public.friends f where (f.asker = public.me() and f.target = friend_remove.other) or (f.asker = friend_remove.other and f.target = public.me() and f.accepted_at is not null);
  return public.my_friends();
end $$;

-- My list: requests to me, friends, my requests. Blocked players are left out.
create function public.my_friends() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nick', x.nick, 'aura', x.aura, 'vip', x.vip, 'state', x.state) order by x.rank, lower(x.nick)), '[]'::jsonb)
  from (
    select distinct p.user_id id, coalesce(p.nick, p.appearance->>'name', 'Гість') nick, p.aura, p.vip, s.state, case s.state when 'in' then 0 when 'yes' then 1 else 2 end rank
    from public.friends f
    cross join lateral (select case when f.asker = public.me() then f.target else f.asker end other) o
    cross join lateral (select public.friend_state(public.me(), o.other) state) s
    join public.profiles p on p.user_id = o.other and not p.blocked
    where public.me() in (f.asker, f.target) and s.state <> 'none'
  ) x
$$;
