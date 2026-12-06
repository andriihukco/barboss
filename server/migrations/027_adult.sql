-- Entering the bar needs only a confirmation of 18+. Age, city and character are filled in later, so they are no longer required to come in.
alter table public.profiles add column adult boolean not null default false;
-- Everybody who gave an age has already confirmed it.
update public.profiles set adult = true where age is not null;

create function public.confirm_adult() returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  update public.profiles set adult = true where user_id = public.me() and not blocked returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;

-- A saved passport (age 18 to 99) also counts as the confirmation.
create or replace function public.save_passport(age int, city text, trait text)
returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if age is null or age < 18 or age > 99 then raise exception 'bad_passport_age'; end if;
  if city is null or btrim(city) !~ '^[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ ''’.-]{0,29}$' then raise exception 'bad_passport_city'; end if;
  if trait is null or trait not in ('soul', 'observer', 'joker', 'dreamer', 'boss', 'rebel') then raise exception 'bad_passport_trait'; end if;
  update public.profiles
    set age = save_passport.age, city = btrim(save_passport.city), trait = save_passport.trait, adult = true
    where user_id = public.me() and not blocked
    returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;
