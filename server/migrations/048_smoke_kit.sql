-- Smoking kit: a tobacco heater with its sticks, a vape with its liquid, and lighters. Matches are free and need no row.
-- Devices and lighters are bought once and kept in the bag; sticks and liquid are sold only to whoever owns (or is buying in the same cart) the device.
-- light_up takes one cigarette, stick or vape refill out of the pocket. A cigarette or a stick leaves a butt (cig_lit, see 032); a vape does not.
alter table public.catalog add column gear boolean not null default false, add column needs text;
insert into public.catalog (id, price, stock, qty, keep, gear, needs) values
  ('heater', 900, null, 1, true, true, null), ('heat-sticks', 150, null, 20, true, false, 'heater'),
  ('vape', 600, null, 1, true, true, null), ('vape-liquid', 120, null, 20, true, false, 'vape'),
  ('lighter', 40, null, 1, true, true, null), ('lighter-clip', 120, null, 1, true, true, null), ('lighter-petrol', 450, null, 1, true, true, null);

-- As in 037_glass_return.sql, and a device is bought once, a refill only with its device.
create or replace function public.buy_item(item text) returns public.profiles language plpgsql as $$
declare c public.catalog; p public.profiles; h public.house;
begin
  select * into c from public.catalog where id = item;
  if not found then raise exception 'no_item'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked;
  if c.gear and coalesce((p.bag ->> c.id)::int, 0) > 0 then raise exception 'have_it'; end if;
  if c.needs is not null and coalesce((p.bag ->> c.needs)::int, 0) <= 0 then raise exception 'no_device'; end if;
  if c.bar then h := public.house_open(); end if;
  if c.glass and h.dirty >= h.glasses then raise exception 'no_glass'; end if;
  update public.profiles set
    wallet = wallet - c.price,
    cigarettes = cigarettes + case when c.stock = 'cigarettes' then c.qty else 0 end,
    snack = snack + case when c.stock = 'snack' then c.qty else 0 end,
    coffee = coffee + case when c.stock = 'coffee' then c.qty else 0 end,
    pet_food = pet_food + case when c.stock = 'pet_food' then c.qty else 0 end,
    bag = case when c.keep then bag || jsonb_build_object(c.id, coalesce((bag ->> c.id)::int, 0) + greatest(c.qty, 1)) else bag end,
    glass_out = case when c.glass then now() else glass_out end
  where user_id = public.me() and wallet >= c.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  if c.bar then update public.house set till = till + c.price, sold = sold + c.price, dirty = dirty + c.glass::int; end if;
  return p;
end $$;

-- Devices and lighters are tools, not food: the bag never hands them out one by one.
create or replace function public.use_bag(item text) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if exists (select 1 from public.catalog c where c.id = use_bag.item and (c.gear or c.needs is not null)) then raise exception 'no_stock'; end if;
  update public.profiles set
    bag = case when (bag ->> use_bag.item)::int <= 1 then bag - use_bag.item else bag || jsonb_build_object(use_bag.item, (bag ->> use_bag.item)::int - 1) end
  where user_id = public.me() and coalesce((bag ->> use_bag.item)::int, 0) > 0
  returning * into p;
  if not found then raise exception 'no_stock'; end if;
  return p;
end $$;

-- One cigarette ('cig'), heater stick ('stick') or vape refill ('vape') out of the pocket, to be lit now.
create function public.light_up(kind text) returns public.profiles language plpgsql as $$
declare p public.profiles; refill text; device text;
begin
  if light_up.kind = 'cig' then
    update public.profiles set cigarettes = cigarettes - 1, cig_lit = now() where user_id = public.me() and not blocked and cigarettes > 0 returning * into p;
    if not found then raise exception 'no_stock'; end if;
    return p;
  end if;
  if light_up.kind = 'stick' then refill := 'heat-sticks'; device := 'heater';
  elsif light_up.kind = 'vape' then refill := 'vape-liquid'; device := 'vape';
  else raise exception 'no_item'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  if coalesce((p.bag ->> device)::int, 0) <= 0 then raise exception 'no_device'; end if;
  if coalesce((p.bag ->> refill)::int, 0) <= 0 then raise exception 'no_stock'; end if;
  update public.profiles set
    bag = case when (bag ->> refill)::int <= 1 then bag - refill else bag || jsonb_build_object(refill, (bag ->> refill)::int - 1) end,
    cig_lit = case when light_up.kind = 'stick' then now() else cig_lit end
  where user_id = public.me() returning * into p;
  return p;
end $$;
