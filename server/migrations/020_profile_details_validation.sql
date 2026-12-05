create or replace function public.save_profile_details(bio text, hobbies jsonb, socials jsonb, share_socials boolean)
returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if bio is null or char_length(btrim(bio)) > 180 then raise exception 'bad_profile_bio'; end if;
  if hobbies is null or jsonb_typeof(hobbies) <> 'array' or jsonb_array_length(hobbies) > 5
    or exists (
      select 1 from jsonb_array_elements(hobbies) h
      where jsonb_typeof(h) <> 'string'
        or h #>> '{}' not in ('music', 'karaoke', 'cocktails', 'games', 'dance', 'books', 'animals', 'travel', 'cycling', 'art', 'sports', 'movies')
    ) then raise exception 'bad_profile_hobbies'; end if;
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
        socials = save_profile_details.socials,
        share_socials = coalesce(save_profile_details.share_socials, false)
    where user_id = public.me() and not blocked
    returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;
