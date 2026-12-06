-- Where a drinker leaves the empty glass changes their aura: on the dish table in the scullery +2, anywhere else -3.
-- One glass per bought cocktail: buying a glass drink stamps glass_out, putting the glass down clears it.
-- The table pays only for a glass held at least 20 seconds (five sips take longer), and at most 5 times a day.
-- Whether the player stood at the dish table is checked by the server (server/social.ts) from where the hall last saw them.

alter table public.profiles add column glass_out timestamptz;

create table public.glasses_back (
  user_id uuid not null references public.users (id) on delete cascade,
  place text not null check (place in ('tray', 'floor')),
  aura int not null,
  at timestamptz not null default now()
);
create index on public.glasses_back (user_id, at);

-- As in 025_bag.sql, and a cocktail in a glass now stamps glass_out.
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
    bag = case when c.keep then bag || jsonb_build_object(c.id, coalesce((bag ->> c.id)::int, 0) + greatest(c.qty, 1)) else bag end,
    glass_out = case when c.glass then now() else glass_out end
  where user_id = public.me() and wallet >= c.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  if c.bar then update public.house set till = till + c.price, sold = sold + c.price, dirty = dirty + c.glass::int; end if;
  return p;
end $$;

create function public.return_glass(place text) returns jsonb language plpgsql as $$
declare p public.profiles; delta int; total int; why text;
begin
  if return_glass.place not in ('tray', 'floor') then raise exception 'no_place'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  -- A glass can be carried round for a while; two hours is room for a long evening, not for saving glasses up.
  if p.glass_out is null or p.glass_out < now() - interval '2 hours' then raise exception 'glass_gone'; end if;
  why := case
    when return_glass.place = 'floor' then 'floor'
    when p.glass_out > now() - interval '20 seconds' then 'early'
    when (select count(*) from public.glasses_back g where g.user_id = public.me() and g.place = 'tray' and g.aura > 0 and g.at > now() - interval '24 hours') >= 5 then 'limit'
    else 'tray' end;
  delta := case why when 'floor' then -3 when 'tray' then 2 else 0 end;
  update public.profiles set aura = greatest(0, aura + delta), glass_out = null where user_id = public.me() returning aura into total;
  insert into public.glasses_back (user_id, place, aura) values (public.me(), return_glass.place, delta);
  return jsonb_build_object('aura', total, 'delta', delta, 'why', why);
end $$;
