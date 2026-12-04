-- Unique nicknames, aura (the rating players give each other) and clothes bought with game money.
alter table public.profiles add nick text, add nick_at timestamptz, add aura int not null default 0, add owned text[] not null default '{}';
create unique index profiles_nick on public.profiles (lower(nick));

/* Like on Twitch: the first name is free to choose, the next one after 60 days. Only the size of letters may change at any time. */
create function public.set_nick(nick text) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if set_nick.nick is null or set_nick.nick !~ '^[A-Za-z0-9][A-Za-z0-9_]{3,24}$' then raise exception 'nick_form'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  if p.nick is not null and lower(p.nick) <> lower(set_nick.nick) and p.nick_at > now() - interval '60 days' then raise exception 'nick_wait'; end if;
  update public.profiles w set nick = set_nick.nick, nick_at = case when lower(w.nick) = lower(set_nick.nick) then w.nick_at else now() end,
    appearance = case when w.appearance is null then null else w.appearance || jsonb_build_object('name', set_nick.nick) end
  where w.user_id = public.me() returning * into p;
  return p;
exception when unique_violation then raise exception 'nick_taken';
end $$;

/* The game server supplies the price and the aura that is needed. */
create function public.buy_wear(item text, price int, need int) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  if item = any (p.owned) then return p; end if;
  if p.aura < need then raise exception 'low_aura'; end if;
  if p.wallet < price then raise exception 'no_money'; end if;
  update public.profiles set wallet = wallet - price, owned = owned || item where user_id = public.me() returning * into p;
  return p;
end $$;

create table public.aura_gifts (
  giver uuid not null references public.users (id) on delete cascade,
  target uuid not null references public.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index on public.aura_gifts (giver, at);

/* +1 to somebody in the same hall: three times a day, once a day to the same person, and not from brand new players. */
create function public.give_aura(target uuid) returns jsonb language plpgsql as $$
declare p public.profiles; total int;
begin
  if target = public.me() then raise exception 'aura_self'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  if p.nick is null or p.created_at > now() - interval '10 minutes' then raise exception 'aura_new'; end if;
  if exists (select 1 from public.aura_gifts g where g.giver = public.me() and g.target = give_aura.target and g.at > now() - interval '24 hours') then raise exception 'aura_again'; end if;
  if (select count(*) from public.aura_gifts g where g.giver = public.me() and g.at > now() - interval '24 hours') >= 3 then raise exception 'aura_limit'; end if;
  insert into public.aura_gifts (giver, target) values (public.me(), give_aura.target);
  update public.profiles set aura = aura + 1 where user_id = give_aura.target returning aura into total;
  return jsonb_build_object('aura', total);
end $$;
