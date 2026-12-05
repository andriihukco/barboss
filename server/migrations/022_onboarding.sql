-- Passport details shown on the ID card, and a flag for the barman's welcome (new players only).
alter table public.profiles
  add column age smallint,
  add column city text not null default '',
  add column trait text not null default '',
  add column welcomed boolean not null default true,
  add constraint profiles_age_range check (age is null or age between 18 and 99),
  add constraint profiles_city_shape check (city = '' or city ~ '^[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ ''’.-]{0,29}$'),
  add constraint profiles_trait_known check (trait in ('', 'soul', 'observer', 'joker', 'dreamer', 'boss', 'rebel'));
-- Everybody who exists now has already been inside; only new profiles see the welcome.
alter table public.profiles alter column welcomed set default false;

create function public.save_passport(age int, city text, trait text)
returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if age is null or age < 18 or age > 99 then raise exception 'bad_passport_age'; end if;
  if city is null or btrim(city) !~ '^[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ ''’.-]{0,29}$' then raise exception 'bad_passport_city'; end if;
  if trait is null or trait not in ('soul', 'observer', 'joker', 'dreamer', 'boss', 'rebel') then raise exception 'bad_passport_trait'; end if;
  update public.profiles
    set age = save_passport.age, city = btrim(save_passport.city), trait = save_passport.trait
    where user_id = public.me() and not blocked
    returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;

create function public.finish_welcome() returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  update public.profiles set welcomed = true where user_id = public.me() and not blocked returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;
