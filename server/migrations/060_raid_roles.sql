-- The role a player takes into a round match (src/game/raid/roles.ts). The database only remembers the choice: the game server checks at the start of a
-- match that the player has earned the role, so a row naming a role they do not have is harmless.
create table public.raid_loadout (
  user_id uuid primary key references public.users (id) on delete cascade,
  role text check (role in ('singer', 'barman', 'card', 'billiard'))
);
alter table public.raid_loadout enable row level security;

create function public.my_raid_role() returns text language plpgsql as $$
declare r text;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  select role into r from public.raid_loadout where user_id = public.me();
  return r;
end $$;

-- `role` null clears the choice.
create function public.set_raid_role(role text) returns text language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  if set_raid_role.role is not null and set_raid_role.role not in ('singer', 'barman', 'card', 'billiard') then raise exception 'bad_role'; end if;
  insert into public.raid_loadout (user_id, role) values (public.me(), set_raid_role.role)
  on conflict (user_id) do update set role = excluded.role;
  return set_raid_role.role;
end $$;

-- A won round match pays 60: at most 5 a day, one every 10 minutes. Only the server asks for it (it has seen the match).
insert into public.rewards (kind, amount, cooldown, daily) values ('round_win', 60, interval '10 minutes', 5);
