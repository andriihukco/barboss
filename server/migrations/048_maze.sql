-- Закулісся: stars, the ingredients found there, the deepest room reached, and every pickup of the day.
-- Stars are never money: they buy secret cocktails and a few colours, nothing else (game/maze, game/content).
alter table public.profiles
  add column stars int not null default 0 check (stars >= 0),
  add column finds jsonb not null default '{}' check (jsonb_typeof(finds) = 'object'),
  add column maze_best int not null default 0;

-- One row per find a player picked up on a maze day (06:00 to 06:00 Kyiv, numbered by game/maze mazeDay).
create table public.maze_finds (
  user_id uuid not null references public.users (id) on delete cascade,
  day int not null,
  find text not null,
  kind text not null,
  stars int not null default 0,
  at timestamptz not null default now(),
  primary key (user_id, day, find)
);

-- Called by the game server only, never by a browser: it has checked that the find is the seed's own and that the player stands at it.
-- 40 ingredients and 15 stars a day; a find picked up before answers 'have'. Every answer carries the day's counts (today, today_stars).
create function public.maze_pick(day int, find text, kind text, stars int) returns jsonb language plpgsql as $$
declare n_finds int; n_stars int; got int; p public.profiles;
begin
  if maze_pick.kind not in ('star-cherry', 'silver-mint', 'night-lime', 'fire-pepper', 'gold-honey', 'star', 'chest', 'stash') or maze_pick.stars < 0 or maze_pick.stars > 5 then raise exception 'no_item'; end if;
  select count(*) filter (where f.stars = 0)::int, coalesce(sum(f.stars), 0)::int into n_finds, n_stars from public.maze_finds f where f.user_id = public.me() and f.day = maze_pick.day;
  if exists (select 1 from public.maze_finds f where f.user_id = public.me() and f.day = maze_pick.day and f.find = maze_pick.find) then return jsonb_build_object('state', 'have', 'today', n_finds, 'today_stars', n_stars); end if;
  if (maze_pick.stars = 0 and n_finds >= 40) or (maze_pick.stars > 0 and n_stars >= 15) then return jsonb_build_object('state', 'limit', 'today', n_finds, 'today_stars', n_stars); end if;
  got := least(maze_pick.stars, 15 - n_stars);
  insert into public.maze_finds (user_id, day, find, kind, stars) values (public.me(), maze_pick.day, maze_pick.find, maze_pick.kind, got);
  update public.profiles set
    stars = profiles.stars + got,
    finds = case when maze_pick.stars = 0 then profiles.finds || jsonb_build_object(maze_pick.kind, coalesce((profiles.finds ->> maze_pick.kind)::int, 0) + 1) else profiles.finds end
  where user_id = public.me() and not blocked returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return jsonb_build_object('state', 'ok', 'stars', p.stars, 'finds', p.finds, 'got', got, 'today', n_finds + (case when maze_pick.stars = 0 then 1 else 0 end), 'today_stars', n_stars + got);
end $$;

-- Called by the game server only: the deepest room a player has reached, kept when it is a new record.
create function public.maze_depth(depth int) returns int language plpgsql as $$
declare best int;
begin
  update public.profiles set maze_best = greatest(maze_best, least(maze_depth.depth, 100000)) where user_id = public.me() returning maze_best into best;
  return coalesce(best, 0);
end $$;

-- A secret cocktail: one found ingredient and a few stars; it goes into the bag and is drunk from there (use_bag).
create function public.brew_secret(item text) returns public.profiles language plpgsql as $$
declare need text; price int; p public.profiles;
begin
  select s.need, s.stars into need, price from (values
    ('secret-zoriana-nich', 'star-cherry', 2), ('secret-sribnyi-tuman', 'silver-mint', 3), ('secret-pivnichne-siaivo', 'night-lime', 4),
    ('secret-vohnianyi-tanok', 'fire-pepper', 5), ('secret-medovyi-misiats', 'gold-honey', 8)) s(id, need, stars) where s.id = brew_secret.item;
  if not found then raise exception 'no_item'; end if;
  update public.profiles set
    stars = stars - price,
    finds = case when (finds ->> need)::int <= 1 then finds - need else finds || jsonb_build_object(need, (finds ->> need)::int - 1) end,
    bag = bag || jsonb_build_object(brew_secret.item, coalesce((bag ->> brew_secret.item)::int, 0) + 1)
  where user_id = public.me() and not blocked and stars >= price and coalesce((finds ->> need)::int, 0) > 0
  returning * into p;
  if not found then
    if (select coalesce((finds ->> need)::int, 0) from public.profiles where user_id = public.me()) = 0 then raise exception 'no_find'; end if;
    raise exception 'no_stars';
  end if;
  return p;
end $$;

-- Clothes may cost stars instead of money (the price list is the server's own, server/social.ts).
drop function public.buy_wear(text, int, int);
create function public.buy_wear(item text, price int, need int, stars int default 0) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  if item = any (p.owned) then return p; end if;
  if p.aura < need then raise exception 'low_aura'; end if;
  if p.wallet < price then raise exception 'no_money'; end if;
  if p.stars < buy_wear.stars then raise exception 'no_stars'; end if;
  update public.profiles set wallet = wallet - price, stars = profiles.stars - buy_wear.stars, owned = owned || item where user_id = public.me() returning * into p;
  return p;
end $$;
