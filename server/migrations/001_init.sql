-- BarBoss: players, wallets, shop, rewards, wall ads and their auction.
-- Browsers never reach the database. The game server calls these functions and says who is asking in app.uid and app.admin.

create table public.users (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now());
create table public.sessions (
  token bytea primary key, -- sha-256, so a copy of this table opens nothing
  user_id uuid references public.users (id) on delete cascade, -- null = admin
  expires_at timestamptz not null
);
create table public.ad_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  data bytea not null,
  created_at timestamptz not null default now()
);
create function public.me() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;

-- ---------- players and money ----------
create table public.profiles (
  user_id uuid primary key references public.users (id) on delete cascade,
  wallet int not null default 500 check (wallet >= 0),
  cigarettes int not null default 0 check (cigarettes >= 0),
  snack int not null default 0 check (snack >= 0),
  coffee int not null default 0 check (coffee >= 0),
  appearance jsonb,
  last_reward jsonb not null default '{}',
  blocked boolean not null default false,
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table public.catalog (
  id text primary key,
  price int not null check (price > 0),
  stock text check (stock in ('cigarettes', 'snack', 'coffee')), -- null = used on the spot
  qty int not null default 0
);
insert into public.catalog values
  ('try-vyshni', 95, null, 0), ('kyivskyi-mul', 85, null, 0), ('karpatskyi-vechir', 80, null, 0),
  ('kozatska-vdacha', 75, null, 0), ('odeskyi-briz', 90, null, 0), ('lvivskyi-doshch', 85, null, 0),
  ('cigs-step', 120, 'cigarettes', 20), ('cigs-nich', 65, 'cigarettes', 10), ('snack', 45, 'snack', 1), ('coffee', 40, 'coffee', 1);

create table public.rewards (kind text primary key, amount int not null, cooldown interval not null);
insert into public.rewards values
  ('serve_perfect', 110, '5 seconds'), ('serve_ok', 45, '5 seconds'), ('dishes', 40, '8 seconds'), ('ttt_win', 30, '20 seconds'),
  ('four_win', 40, '30 seconds'), ('duel_win', 35, '20 seconds'), ('arcade', 35, '60 seconds'), ('karaoke', 70, '90 seconds');

create function public.my_profile() returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  insert into public.profiles (user_id) values (public.me()) on conflict do nothing;
  update public.profiles set seen_at = now() where user_id = public.me() returning * into p;
  if p.blocked then raise exception 'blocked'; end if;
  return p;
end $$;

create function public.buy_item(item text) returns public.profiles language plpgsql as $$
declare c public.catalog; p public.profiles;
begin
  select * into c from public.catalog where id = item;
  if not found then raise exception 'no_item'; end if;
  update public.profiles set
    wallet = wallet - c.price,
    cigarettes = cigarettes + case when c.stock = 'cigarettes' then c.qty else 0 end,
    snack = snack + case when c.stock = 'snack' then c.qty else 0 end,
    coffee = coffee + case when c.stock = 'coffee' then c.qty else 0 end
  where user_id = public.me() and wallet >= c.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  return p;
end $$;

create function public.use_item(stock text) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  update public.profiles set
    cigarettes = cigarettes - (use_item.stock = 'cigarettes')::int,
    snack = snack - (use_item.stock = 'snack')::int,
    coffee = coffee - (use_item.stock = 'coffee')::int
  where user_id = public.me()
    and case use_item.stock when 'cigarettes' then cigarettes when 'snack' then snack when 'coffee' then coffee else 0 end > 0
  returning * into p;
  if not found then raise exception 'no_stock'; end if;
  return p;
end $$;

create function public.claim_reward(kind text) returns public.profiles language plpgsql as $$
declare r public.rewards; p public.profiles;
begin
  select * into r from public.rewards w where w.kind = claim_reward.kind;
  if not found then raise exception 'no_reward'; end if;
  update public.profiles set wallet = wallet + r.amount, last_reward = last_reward || jsonb_build_object(r.kind, now())
  where user_id = public.me() and not blocked and coalesce((last_reward ->> r.kind)::timestamptz, '-infinity') < now() - r.cooldown
  returning * into p;
  if not found then raise exception 'too_fast'; end if;
  return p;
end $$;

create function public.play_dice(stake int) returns jsonb language plpgsql as $$
declare p public.profiles;
  mine int := 2 + floor(random() * 6)::int + floor(random() * 6)::int;
  house int := 2 + floor(random() * 6)::int + floor(random() * 6)::int;
begin
  if stake is null or stake not between 1 and 100 then raise exception 'bad_stake'; end if;
  update public.profiles set wallet = wallet + sign(mine - house)::int * stake
  where user_id = public.me() and wallet >= stake and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  return to_jsonb(p) || jsonb_build_object('mine', mine, 'house', house);
end $$;

create function public.save_appearance(look jsonb) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if jsonb_typeof(look) <> 'object' or length(look::text) > 1500 then raise exception 'bad_look'; end if;
  update public.profiles set appearance = look where user_id = public.me() returning * into p;
  return p;
end $$;

-- ---------- ads ----------
create table public.ad_slots (
  slot int primary key check (slot between 1 and 6),
  title text not null,
  subtitle text not null default '',
  color text not null default '#b3123d' check (color ~ '^#[0-9a-fA-F]{6}$'),
  min_bid int not null default 200 check (min_bid > 0) -- hryvnias for 24 hours
);
insert into public.ad_slots values
  (1, 'Тут може бути ваша реклама', 'Рекламне місце №1', '#b3123d', 200),
  (2, 'Жива музика щоп’ятниці', 'BarBoss, 20:00', '#23456b', 200),
  (3, 'Турнір із хрестиків-нуликів', '30 ₴ за кожну перемогу', '#a8632a', 200),
  (4, 'Тут може бути ваша реклама', 'Місце №4', '#2f4a3d', 200),
  (5, 'Караоке щовечора', 'Підійдіть до мікрофона', '#5a2348', 500),
  (6, 'Зал росте разом із гостями', 'За цією стіною ще столики', '#2f5f86', 200);

create table public.ad_bids (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  slot int not null references public.ad_slots (slot),
  title text not null check (length(title) between 2 and 60),
  subtitle text not null default '' check (length(subtitle) <= 90),
  link_url text check (link_url ~ '^https://[^\s<>"]{4,250}$'),
  image uuid references public.ad_images (id),
  contact text not null check (length(contact) between 5 and 120), -- only admins see it
  amount int not null check (amount between 1 and 1000000), -- hryvnias for 24 hours
  -- pending: waits for a look; approved: waits for payment; paid: waits for its turn
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'live', 'ended', 'rejected')),
  note text not null default '',
  created_at timestamptz not null default now(),
  ends_at timestamptz,
  clicks int not null default 0
);
create index on public.ad_bids (slot, status);
create unique index one_live_ad_per_slot on public.ad_bids (slot) where status = 'live';

/* Finished ads leave; the highest paid bid takes the free place for 24 hours. */
create function public.settle_ads() returns void language plpgsql as $$
begin
  if not pg_try_advisory_xact_lock(4243) then return; end if;
  update public.ad_bids set status = 'ended' where status = 'live' and ends_at <= now();
  update public.ad_bids b set status = 'live', ends_at = now() + interval '24 hours'
  from (select distinct on (slot) id from public.ad_bids where status = 'paid' order by slot, amount desc, created_at) w
  where b.id = w.id and not exists (select 1 from public.ad_bids l where l.slot = b.slot and l.status = 'live');
end $$;
/* The next bid must beat every accepted bid that still waits for this place by a tenth. */
create function public.next_bid(s int) returns int language sql stable as $$
  select greatest(a.min_bid, coalesce((select ceil(max(amount) * 1.1)::int from public.ad_bids where slot = s and status in ('approved', 'paid')), 0)) from public.ad_slots a where a.slot = s;
$$;
create function public.current_ads() returns jsonb language plpgsql as $$
begin
  perform public.settle_ads();
  return (select jsonb_agg(jsonb_build_object('slot', s.slot, 'title', coalesce(b.title, s.title), 'subtitle', case when b.id is null then s.subtitle else b.subtitle end, 'color', s.color,
    'image', b.image, 'link_url', b.link_url, 'ends_at', b.ends_at, 'next_bid', public.next_bid(s.slot)) order by s.slot)
  from public.ad_slots s left join public.ad_bids b on b.slot = s.slot and b.status = 'live');
end $$;
create function public.my_bids() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'slot', slot, 'title', title, 'amount', amount, 'status', status, 'note', note, 'created_at', created_at, 'ends_at', ends_at) order by created_at desc), '[]')
  from public.ad_bids where user_id = public.me();
$$;
create function public.place_bid(slot int, title text, subtitle text, link_url text, image uuid, contact text, amount int) returns jsonb language plpgsql as $$
declare least_bid int;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  if exists (select 1 from public.profiles p where p.user_id = public.me() and p.blocked) then raise exception 'blocked'; end if;
  perform pg_advisory_xact_lock(4244);
  if (select count(*) from public.ad_bids b where b.user_id = public.me() and b.status = 'pending') >= 3 then raise exception 'too_many_bids'; end if;
  least_bid := public.next_bid(place_bid.slot);
  if least_bid is null then raise exception 'no_slot'; end if;
  if place_bid.amount is null or place_bid.amount < least_bid then raise exception 'low_bid'; end if;
  if place_bid.image is not null and not exists (select 1 from public.ad_images i where i.id = place_bid.image and i.user_id = public.me()) then raise exception 'bad_image'; end if;
  insert into public.ad_bids (user_id, slot, title, subtitle, link_url, image, contact, amount)
  values (public.me(), place_bid.slot, trim(place_bid.title), trim(coalesce(place_bid.subtitle, '')), nullif(trim(place_bid.link_url), ''), place_bid.image, trim(place_bid.contact), place_bid.amount);
  return public.my_bids();
end $$;
create function public.ad_click(ad int) returns void language sql as $$
  update public.ad_bids set clicks = clicks + 1 where slot = ad and status = 'live';
$$;

-- ---------- admin ----------
create function public.must_be_admin() returns void language plpgsql stable as $$
begin if coalesce(current_setting('app.admin', true), '') <> 'yes' then raise exception 'not_admin'; end if; end $$;

create function public.admin_overview() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin(); perform public.settle_ads();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles), 'today', (select count(*) from public.profiles where seen_at > now() - interval '24 hours'),
    'income', (select coalesce(sum(amount), 0) from public.ad_bids where status in ('paid', 'live', 'ended')),
    'slots', (select jsonb_agg(to_jsonb(s) || jsonb_build_object('next_bid', public.next_bid(s.slot)) order by s.slot) from public.ad_slots s));
end $$;
create function public.admin_users(search text, page int) returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  return (select coalesce(jsonb_agg(to_jsonb(u)), '[]') from (
    select p.user_id id, coalesce(p.appearance ->> 'name', '') as name, p.wallet, p.blocked, p.created_at, p.seen_at
    from public.profiles p
    where coalesce(p.appearance ->> 'name', '') ilike '%' || replace(replace(coalesce(search, ''), '%', ''), '_', '') || '%'
    order by p.seen_at desc limit 50 offset greatest(page, 0) * 50) u);
end $$;
create function public.admin_block(id uuid, off boolean) returns void language plpgsql as $$
begin
  perform public.must_be_admin();
  update public.profiles set blocked = off where user_id = admin_block.id;
end $$;
create function public.admin_bids() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin(); perform public.settle_ads();
  return (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from (select * from public.ad_bids order by (status = 'pending') desc, created_at desc limit 200) b);
end $$;
create function public.admin_set_bid(id uuid, status text, note text) returns void language plpgsql as $$
declare was text;
begin
  perform public.must_be_admin();
  select b.status into was from public.ad_bids b where b.id = admin_set_bid.id for update;
  if not coalesce((was = 'pending' and admin_set_bid.status in ('approved', 'rejected')) or (was = 'approved' and admin_set_bid.status in ('paid', 'rejected'))
    or (was in ('paid', 'live') and admin_set_bid.status = 'ended'), false) then raise exception 'bad_step'; end if;
  update public.ad_bids b set status = admin_set_bid.status, note = left(coalesce(admin_set_bid.note, ''), 200) where b.id = admin_set_bid.id;
  perform public.settle_ads();
end $$;
create function public.admin_set_slot(slot int, title text, subtitle text, min_bid int) returns void language plpgsql as $$
begin
  perform public.must_be_admin();
  update public.ad_slots s set title = admin_set_slot.title, subtitle = admin_set_slot.subtitle, min_bid = admin_set_slot.min_bid where s.slot = admin_set_slot.slot;
end $$;
