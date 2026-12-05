-- Drinks, snacks and medicine used to be taken on the spot. Now they are kept in a bag (item id -> count) and used when the player chooses.
-- The price stays here; what each thing does for the needs is applied by the client from its content list, like cigarettes and coffee.
alter table public.profiles add column bag jsonb not null default '{}' check (jsonb_typeof(bag) = 'object');
alter table public.catalog add column keep boolean not null default false;
update public.catalog set keep = true where stock is null and id in (
  'red-bull', 'zhyvchyk', 'kvas', 'soda', 'sausage-roll', 'mivina', 'seeds', 'corn-puffs', 'curd-bar', 'chocolate',
  'charcoal', 'sorbent', 'salts', 'vitamin-c');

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
    coffee = coffee + case when c.stock = 'coffee' then c.qty else 0 end,
    pet_food = pet_food + case when c.stock = 'pet_food' then c.qty else 0 end,
    bag = case when c.keep then bag || jsonb_build_object(c.id, coalesce((bag ->> c.id)::int, 0) + greatest(c.qty, 1)) else bag end
  where user_id = public.me() and wallet >= c.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  if c.bar then update public.house set till = till + c.price, sold = sold + c.price, dirty = dirty + c.glass::int; end if;
  return p;
end $$;

-- Takes one thing out of the bag. Only the server decides whether the player has it.
create or replace function public.use_bag(item text) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  update public.profiles set
    bag = case when (bag ->> use_bag.item)::int <= 1 then bag - use_bag.item else bag || jsonb_build_object(use_bag.item, (bag ->> use_bag.item)::int - 1) end
  where user_id = public.me() and coalesce((bag ->> use_bag.item)::int, 0) > 0
  returning * into p;
  if not found then raise exception 'no_stock'; end if;
  return p;
end $$;
