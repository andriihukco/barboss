-- The bar has its own till. Guests fill it, the staff are paid from it, and every drink leaves a dirty glass.
create table public.house (
  one boolean primary key default true check (one),
  till bigint not null default 3000 check (till >= 0),
  dirty int not null default 6 check (dirty between 0 and 24),
  glasses int not null default 24,
  sold bigint not null default 0,
  wages bigint not null default 0,
  washed bigint not null default 0,
  touched timestamptz not null default now()
);
insert into public.house default values;
alter table public.house enable row level security;

-- What the bar sells, and what it serves in a glass. The pharmacy next door keeps its own money.
alter table public.catalog add column bar boolean not null default false, add column glass boolean not null default false;
update public.catalog set glass = id in ('try-vyshni', 'kyivskyi-mul', 'karpatskyi-vechir', 'kozatska-vdacha', 'odeskyi-briz', 'lvivskyi-doshch');
update public.catalog set bar = glass or stock is not null;

-- A bar that sells well pays well; a bar with an empty till pays half.
create function public.house_rate(till bigint) returns numeric language sql immutable as $$
  select case when till < 500 then 0.5 when till < 5000 then 1 when till < 10000 then 1.5 else 2 end $$;

-- Locks the till for this change. While nobody washes up, the barman cleans a glass every five minutes and takes 10 for it, but he never does the last six.
create function public.house_open() returns public.house language plpgsql as $$
declare h public.house; n int;
begin
  select * into h from public.house for update;
  n := least(floor(extract(epoch from now() - h.touched) / 300)::int, greatest(h.dirty - 6, 0));
  if n > 0 then
    update public.house set dirty = dirty - n, washed = washed + n, wages = wages + least(till, n * 10), till = till - least(till, n * 10), touched = now() returning * into h;
  elsif h.dirty <= 6 then
    update public.house set touched = now() returning * into h;
  end if;
  return h;
end $$;

create function public.house_state() returns jsonb language plpgsql as $$
declare h public.house;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  h := public.house_open();
  return jsonb_build_object('till', h.till, 'dirty', h.dirty, 'glasses', h.glasses, 'sold', h.sold, 'wages', h.wages, 'washed', h.washed, 'per_glass', 10 * public.house_rate(h.till));
end $$;

create or replace function public.buy_item(item text) returns public.profiles language plpgsql as $$
declare c public.catalog; p public.profiles; h public.house;
begin
  select * into c from public.catalog where id = item;
  if not found then raise exception 'no_item'; end if;
  if c.bar then h := public.house_open(); end if;
  if c.glass and h.dirty >= h.glasses then raise exception 'no_glass'; end if;
  update public.profiles set
    wallet = wallet - c.price,
    cigarettes = cigarettes + case when c.stock = 'cigarettes' then c.qty else 0 end,
    snack = snack + case when c.stock = 'snack' then c.qty else 0 end,
    coffee = coffee + case when c.stock = 'coffee' then c.qty else 0 end
  where user_id = public.me() and wallet >= c.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  if c.bar then update public.house set till = till + c.price, sold = sold + c.price, dirty = dirty + c.glass::int; end if;
  return p;
end $$;

-- Washing and serving are work: the till pays. Prizes of games and karaoke stay as they were.
create or replace function public.claim_reward(kind text) returns public.profiles language plpgsql as $$
declare r public.rewards; p public.profiles; h public.house; pay int; n int := 0; guest int := 0;
begin
  select * into r from public.rewards w where w.kind = claim_reward.kind;
  if not found then raise exception 'no_reward'; end if;
  pay := r.amount;
  if r.kind in ('dishes', 'serve_perfect', 'serve_ok') then
    h := public.house_open();
    if r.kind = 'dishes' then
      n := least(4, h.dirty);
      if n = 0 then raise exception 'no_dirty'; end if;
      pay := r.amount * n / 4;
    else
      guest := case r.kind when 'serve_perfect' then 120 else 70 end; -- the served guest's bill
    end if;
    pay := least(h.till + guest, round(pay * public.house_rate(h.till)))::int;
  end if;
  update public.profiles set wallet = wallet + pay, last_reward = last_reward || jsonb_build_object(r.kind, now())
  where user_id = public.me() and not blocked and coalesce((last_reward ->> r.kind)::timestamptz, '-infinity') < now() - r.cooldown
  returning * into p;
  if not found then raise exception 'too_fast'; end if;
  if h.one then
    update public.house set till = till + guest - pay, sold = sold + guest, wages = wages + pay, washed = washed + n,
      dirty = least(glasses, dirty - n + (guest > 0)::int), touched = case when n > 0 then now() else touched end;
  end if;
  return p;
end $$;
