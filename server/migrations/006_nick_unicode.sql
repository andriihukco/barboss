-- Nicknames may use Cyrillic and # @ ? ' _ . "Тарас" and "тарас" are one name whatever the database locale is.
create function public.nick_key(n text) returns text language sql immutable as $$
  select lower(translate(n, 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯЫЭЪЁ', 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюяыэъё'))
$$;
drop index public.profiles_nick;
create unique index profiles_nick on public.profiles (public.nick_key(nick));

create or replace function public.set_nick(nick text) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if set_nick.nick is null or set_nick.nick !~ '^[A-Za-zЀ-ӿ][A-Za-z0-9Ѐ-ӿ#@?''_]{3,24}$' then raise exception 'nick_form'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  if p.nick is not null and public.nick_key(p.nick) <> public.nick_key(set_nick.nick) and p.nick_at > now() - interval '60 days' then raise exception 'nick_wait'; end if;
  update public.profiles w set nick = set_nick.nick, nick_at = case when public.nick_key(w.nick) = public.nick_key(set_nick.nick) then w.nick_at else now() end,
    appearance = case when w.appearance is null then null else w.appearance || jsonb_build_object('name', set_nick.nick) end
  where w.user_id = public.me() returning * into p;
  return p;
exception when unique_violation then raise exception 'nick_taken';
end $$;
