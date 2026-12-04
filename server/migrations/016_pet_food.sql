-- The zoo shop next to the park sells pet food. It is kept in the profile like snacks and coffee, and one portion is spent every time a pet is fed.
-- The price and the number of portions are decided here; the browser only names the item.
alter table public.profiles add column pet_food int not null default 0 check (pet_food >= 0);
alter table public.catalog drop constraint catalog_stock_check;
alter table public.catalog add constraint catalog_stock_check check (stock in ('cigarettes', 'snack', 'coffee', 'pet_food'));
insert into public.catalog (id, price, stock, qty) values ('pet-food-small', 30, 'pet_food', 3), ('pet-food-big', 100, 'pet_food', 12);

-- Like 012, plus the pet food. The zoo keeps its own money, like the pharmacy: only the bar's items (bar = true) go through the bar's till.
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
    pet_food = pet_food + case when c.stock = 'pet_food' then c.qty else 0 end
  where user_id = public.me() and wallet >= c.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  if c.bar then update public.house set till = till + c.price, sold = sold + c.price, dirty = dirty + c.glass::int; end if;
  return p;
end $$;

create or replace function public.use_item(stock text) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  update public.profiles set
    cigarettes = cigarettes - (use_item.stock = 'cigarettes')::int,
    snack = snack - (use_item.stock = 'snack')::int,
    coffee = coffee - (use_item.stock = 'coffee')::int,
    pet_food = pet_food - (use_item.stock = 'pet_food')::int
  where user_id = public.me()
    and case use_item.stock when 'cigarettes' then cigarettes when 'snack' then snack when 'coffee' then coffee when 'pet_food' then pet_food else 0 end > 0
  returning * into p;
  if not found then raise exception 'no_stock'; end if;
  return p;
end $$;
