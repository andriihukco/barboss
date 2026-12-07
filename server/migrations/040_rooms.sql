-- A player's own room: one per player. The layout and the look are the same shapes the admin draws for the upper floor; the server checks
-- them before they get here (and again before anybody is sent into the room). A private room is entered with a token whose hash is kept here.
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique references public.users (id) on delete cascade,
  name text not null,
  kind text not null default 'private' check (kind in ('public', 'private')),
  token_hash text,
  layout jsonb not null,
  style jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rooms enable row level security;

-- Everything the owner may see of the room; the token hash never leaves the database through these.
create function public.my_room() returns jsonb language plpgsql as $$
declare r public.rooms;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  select * into r from public.rooms where owner = public.me();
  if not found then return null; end if;
  return jsonb_build_object('id', r.id, 'name', r.name, 'kind', r.kind, 'layout', r.layout, 'style', r.style, 'private', r.token_hash is not null);
end $$;

create function public.room_create(name text, kind text, layout jsonb, style jsonb, token_hash text) returns jsonb language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  if exists (select 1 from public.rooms where owner = public.me()) then raise exception 'room_limit'; end if;
  if room_create.kind not in ('public', 'private') or (room_create.kind = 'private') <> (room_create.token_hash is not null) then raise exception 'bad_room'; end if;
  insert into public.rooms (owner, name, kind, token_hash, layout, style) values (public.me(), room_create.name, room_create.kind, room_create.token_hash, room_create.layout, room_create.style);
  return public.my_room();
end $$;

create function public.room_save(layout jsonb, style jsonb) returns jsonb language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  update public.rooms set layout = room_save.layout, style = room_save.style, updated_at = now() where owner = public.me();
  if not found then raise exception 'no_room'; end if;
  return public.my_room();
end $$;

create function public.room_rename(name text) returns jsonb language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  update public.rooms set name = room_rename.name, updated_at = now() where owner = public.me();
  if not found then raise exception 'no_room'; end if;
  return public.my_room();
end $$;

-- A new token for a private room (the old one stops working), or no token and a public room.
create function public.room_access(kind text, token_hash text) returns jsonb language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  if room_access.kind not in ('public', 'private') or (room_access.kind = 'private') <> (room_access.token_hash is not null) then raise exception 'bad_room'; end if;
  update public.rooms set kind = room_access.kind, token_hash = room_access.token_hash, updated_at = now() where owner = public.me();
  if not found then raise exception 'no_room'; end if;
  return public.my_room();
end $$;

create function public.room_delete() returns jsonb language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  delete from public.rooms where owner = public.me();
  return jsonb_build_object('ok', true);
end $$;
