-- Onboarding v3 (PR B): the city is picked from a list of settlements and kept by id (server/data/places.json); the name stays in `city` for display.
alter table public.profiles add column place_id int;
alter table public.profiles add constraint profiles_place_id_positive check (place_id is null or place_id > 0);

drop function public.save_passport(int, text, text);
create function public.save_passport(age int, city text, trait text, place_id int default null)
returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  city := coalesce(btrim(city), ''); trait := coalesce(trait, '');
  if age is null or age < 18 or age > 99 then raise exception 'bad_passport_age'; end if;
  -- Names of settlements can have an apostrophe, a hyphen, a dot and up to 40 characters ("Кам’янець-Подільський").
  if city <> '' and city !~ '^[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ ''’ʼ.-]{0,39}$' then raise exception 'bad_passport_city'; end if;
  if place_id is not null and (city = '' or place_id < 1) then raise exception 'bad_passport_city'; end if;
  if trait <> '' and trait not in ('soul', 'observer', 'joker', 'dreamer', 'boss', 'rebel') then raise exception 'bad_passport_trait'; end if;
  update public.profiles
    set age = save_passport.age, city = save_passport.city, trait = save_passport.trait, adult = true,
        place_id = case when save_passport.city = '' then null else save_passport.place_id end
    where user_id = public.me() and not blocked
    returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;
