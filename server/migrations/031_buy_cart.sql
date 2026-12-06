-- A cart: several things bought in one go, each 1 to 9 times. It reuses buy_item for every unit, so prices, stock and the till stay in one place,
-- and it is one transaction: if the wallet runs out half way, nothing is bought.
create or replace function public.buy_cart(cart jsonb) returns public.profiles language plpgsql as $$
declare e record; p public.profiles; n int; total int := 0;
begin
  if cart is null or jsonb_typeof(cart) <> 'object' then raise exception 'no_item'; end if;
  for e in select key, value from jsonb_each(cart) loop
    if jsonb_typeof(e.value) <> 'number' then raise exception 'no_item'; end if;
    n := (e.value)::text::numeric::int;
    if n < 1 or n > 9 then raise exception 'no_item'; end if;
    total := total + n;
    if total > 40 then raise exception 'no_item'; end if;
    for i in 1..n loop p := public.buy_item(e.key); end loop;
  end loop;
  if p.user_id is null then raise exception 'no_item'; end if;
  return p;
end $$;
