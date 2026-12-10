-- Onboarding v3: a player may add up to 2 hobbies of his own (stored as '~Text' in the same list; the server also refuses rude words).
create or replace function public.save_profile_details(bio text, hobbies jsonb, socials jsonb, share_socials boolean, goals jsonb default '[]'::jsonb)
returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  goals := coalesce(goals, '[]'::jsonb);
  if bio is null or char_length(btrim(bio)) > 180 then raise exception 'bad_profile_bio'; end if;
  if hobbies is null or jsonb_typeof(hobbies) <> 'array' or jsonb_array_length(hobbies) > 5
    or exists (
      select 1 from jsonb_array_elements(hobbies) h
      where jsonb_typeof(h) <> 'string'
        or (h #>> '{}' not in (
          'cocktails', 'wine', 'craftbeer', 'karaoke', 'music', 'dance',
          'games', 'dice', 'boardgames', 'quiz', 'videogames', 'movies',
          'art', 'photo', 'books', 'writing', 'crafts', 'fashion',
          'sports', 'gym', 'running', 'cycling', 'hiking',
          'travel', 'animals', 'cooking', 'coffee', 'tech', 'cars', 'volunteering')
          and h #>> '{}' !~ '^~[A-Za-zЀ-ӿ][A-Za-zЀ-ӿ ''’-]{1,19}$')
    )
    or (select count(*) from jsonb_array_elements_text(hobbies) h where h like '~%') > 2
    or (select count(*) <> count(distinct h) from jsonb_array_elements_text(hobbies) h)
    then raise exception 'bad_profile_hobbies'; end if;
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
