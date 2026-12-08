-- Smoking things can be upgraded three times (looks only). gear: item id -> level 1..3.
-- 'cigcase' is the design of the cigarette pack and needs no device; everything else must be in the bag.
alter table public.profiles add column gear jsonb not null default '{}' check (jsonb_typeof(gear) = 'object');

-- `level` is the level the player saw on the button: a second press, or a stale page, buys nothing.
create function public.upgrade_gear(item text, level int) returns public.profiles language plpgsql as $$
declare p public.profiles; base int; cost int;
begin
  if upgrade_gear.item = 'cigcase' then base := 120;
  else select c.price into base from public.catalog c where c.id = upgrade_gear.item and c.gear; end if;
  if base is null then raise exception 'no_item'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  if upgrade_gear.item <> 'cigcase' and coalesce((p.bag ->> upgrade_gear.item)::int, 0) <= 0 then raise exception 'no_device'; end if;
  if upgrade_gear.level is null or upgrade_gear.level < 1 or upgrade_gear.level > 3 or upgrade_gear.level <> coalesce((p.gear ->> upgrade_gear.item)::int, 0) + 1 then raise exception 'have_it'; end if;
  cost := round(base * (array[0.5, 1, 2])[upgrade_gear.level]);
  if p.wallet < cost then raise exception 'no_money'; end if;
  update public.profiles set wallet = wallet - cost, gear = gear || jsonb_build_object(upgrade_gear.item, upgrade_gear.level)
  where user_id = public.me() returning * into p;
  return p;
end $$;
