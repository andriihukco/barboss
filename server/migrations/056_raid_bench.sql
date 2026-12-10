-- The raid workbench: scrap kept from raids that were left alive, and three upgrades of three levels paid for in scrap (src/game/raid/bench.ts).
-- Only the game server adds scrap (it has seen the raid); a player can only spend it.
create table public.raid_bank (
  user_id uuid primary key references public.users (id) on delete cascade,
  scrap int not null default 0 check (scrap >= 0),
  gear jsonb not null default '{}' check (jsonb_typeof(gear) = 'object')
);
alter table public.raid_bank enable row level security;

create function public.my_raid() returns jsonb language plpgsql as $$
declare b public.raid_bank;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  select * into b from public.raid_bank where user_id = public.me();
  return jsonb_build_object('scrap', coalesce(b.scrap, 0), 'gear', coalesce(b.gear, '{}'));
end $$;

-- Called by the game server for the player who got out. Never exposed to the browser.
create function public.raid_bank_add(scrap int) returns int language plpgsql as $$
declare total int;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  if raid_bank_add.scrap is null or raid_bank_add.scrap < 1 or raid_bank_add.scrap > 500 then raise exception 'bad_scrap'; end if;
  insert into public.raid_bank (user_id, scrap) values (public.me(), raid_bank_add.scrap)
  on conflict (user_id) do update set scrap = public.raid_bank.scrap + excluded.scrap
  returning public.raid_bank.scrap into total;
  return total;
end $$;

-- `level` is the level the player saw on the button: a second press, or a stale page, buys nothing.
create function public.raid_upgrade(item text, level int) returns jsonb language plpgsql as $$
declare b public.raid_bank; cost int;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  if raid_upgrade.item not in ('pistol', 'armor', 'reload') then raise exception 'no_item'; end if;
  insert into public.raid_bank (user_id) values (public.me()) on conflict (user_id) do nothing;
  select * into b from public.raid_bank where user_id = public.me() for update;
  if raid_upgrade.level is null or raid_upgrade.level < 1 or raid_upgrade.level > 3 or raid_upgrade.level <> coalesce((b.gear ->> raid_upgrade.item)::int, 0) + 1 then raise exception 'have_it'; end if;
  cost := (case raid_upgrade.item
    when 'pistol' then array[40, 90, 180]
    when 'armor' then array[30, 70, 140]
    else array[25, 60, 120] end)[raid_upgrade.level];
  if b.scrap < cost then raise exception 'no_scrap'; end if;
  update public.raid_bank set scrap = scrap - cost, gear = gear || jsonb_build_object(raid_upgrade.item, raid_upgrade.level)
  where user_id = public.me() returning * into b;
  return jsonb_build_object('scrap', b.scrap, 'gear', b.gear);
end $$;
