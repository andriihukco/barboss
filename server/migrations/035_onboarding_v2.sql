-- Onboarding v2: more hobbies (grouped on the client), goals ("what are you looking for"), and a passport that needs only an age.
-- City and character may stay empty: the player can skip them.
alter table public.profiles add column goals jsonb not null default '[]'::jsonb;
alter table public.profiles add constraint profiles_goals_shape check (jsonb_typeof(goals) = 'array' and jsonb_array_length(goals) <= 2);

drop function public.save_profile_details(text, jsonb, jsonb, boolean);
create function public.save_profile_details(bio text, hobbies jsonb, socials jsonb, share_socials boolean, goals jsonb default '[]'::jsonb)
returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  goals := coalesce(goals, '[]'::jsonb);
  if bio is null or char_length(btrim(bio)) > 180 then raise exception 'bad_profile_bio'; end if;
  if hobbies is null or jsonb_typeof(hobbies) <> 'array' or jsonb_array_length(hobbies) > 5
    or exists (
      select 1 from jsonb_array_elements(hobbies) h
      where jsonb_typeof(h) <> 'string'
        or h #>> '{}' not in (
          'cocktails', 'wine', 'craftbeer', 'karaoke', 'music', 'dance',
          'games', 'dice', 'boardgames', 'quiz', 'videogames', 'movies',
          'art', 'photo', 'books', 'writing', 'crafts', 'fashion',
          'sports', 'gym', 'running', 'cycling', 'hiking',
          'travel', 'animals', 'cooking', 'coffee', 'tech', 'cars', 'volunteering')
    ) then raise exception 'bad_profile_hobbies'; end if;
  if jsonb_typeof(goals) <> 'array' or jsonb_array_length(goals) > 2
    or exists (
      select 1 from jsonb_array_elements(goals) g
      where jsonb_typeof(g) <> 'string' or g #>> '{}' not in ('friends', 'company', 'karaoke', 'talk', 'dating')
    ) then raise exception 'bad_profile_goals'; end if;
  if socials is null or jsonb_typeof(socials) <> 'array' or jsonb_array_length(socials) > 4
    or exists (
      select 1 from jsonb_array_elements(socials) s
      where jsonb_typeof(s) <> 'object'
        or coalesce(s ->> 'platform', '') not in ('instagram', 'tiktok', 'telegram', 'discord', 'youtube', 'website')
        or coalesce(s ->> 'url', '') !~ '^https://[[:alnum:]][[:alnum:].-]*(:[0-9]{1,5})?([/?#][^[:space:]<>"]*)?$'
        or char_length(s ->> 'url') > 240
    ) then raise exception 'bad_profile_socials'; end if;
  update public.profiles
    set bio = btrim(save_profile_details.bio),
        hobbies = save_profile_details.hobbies,
        goals = save_profile_details.goals,
        socials = save_profile_details.socials,
        share_socials = coalesce(save_profile_details.share_socials, false)
    where user_id = public.me() and not blocked
    returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;

-- A passport is an age of 18 to 99. City and character are optional: empty means "skipped".
create or replace function public.save_passport(age int, city text, trait text)
returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  city := coalesce(btrim(city), ''); trait := coalesce(trait, '');
  if age is null or age < 18 or age > 99 then raise exception 'bad_passport_age'; end if;
  if city <> '' and city !~ '^[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ ''’.-]{0,29}$' then raise exception 'bad_passport_city'; end if;
  if trait <> '' and trait not in ('soul', 'observer', 'joker', 'dreamer', 'boss', 'rebel') then raise exception 'bad_passport_trait'; end if;
  update public.profiles
    set age = save_passport.age, city = save_passport.city, trait = save_passport.trait, adult = true
    where user_id = public.me() and not blocked
    returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;
