-- The bar's own song library: files an admin uploads, with the facts about each song and its lyrics.
-- The same songs go into the music machine (free play and orders) and into the karaoke.
create table public.library_songs (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 120),
  artist text not null default '' check (char_length(artist) <= 120),
  year int check (year between 1900 and 2100),
  country text not null default '' check (char_length(country) <= 60),
  category text not null default '' check (char_length(category) <= 40),
  duration int not null default 0 check (duration between 0 and 1200),
  for_jukebox boolean not null default true,
  for_karaoke boolean not null default true,
  enabled boolean not null default true,
  -- Plain text, or LRC with [mm:ss.xx] stamps when the words are synced to the audio.
  lyrics text not null default '' check (char_length(lyrics) <= 40000),
  synced boolean not null default false,
  created_at timestamptz not null default now()
);
-- The audio is kept apart, so listing songs never reads the files.
create table public.library_audio (
  song_id bigint primary key references public.library_songs (id) on delete cascade,
  mime text not null,
  data bytea not null
);
alter table public.library_songs enable row level security;
alter table public.library_audio enable row level security;

-- Songs of the library are ordered in the music machine with numbers 100000 and up (100000 + the song's id).
alter table public.paid_songs drop constraint paid_songs_hit_check;
alter table public.paid_songs add constraint paid_songs_hit_check check (hit between 1 and 199 or hit >= 100000);
create or replace function public.order_song(hit int, price int) returns jsonb language plpgsql as $$
declare p public.profiles; s bigint;
begin
  if order_song.hit is null or not (order_song.hit between 1 and 199 or order_song.hit >= 100000) or order_song.price is null or order_song.price not between 1 and 1000 then raise exception 'bad_song'; end if;
  update public.profiles set wallet = wallet - order_song.price
  where user_id = public.me() and wallet >= order_song.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  insert into public.paid_songs (user_id, hit, price) values (public.me(), order_song.hit, order_song.price) returning id into s;
  return to_jsonb(p) || jsonb_build_object('song', s);
end $$;

-- Several players at once. action: block, unblock, admin, member, remove. Never touches the admin who asks, and never removes another admin.
create function public.admin_people_bulk(ids jsonb, action text) returns int language plpgsql as $$
declare list uuid[]; n int := 0; one uuid; me uuid := public.me();
begin
  perform public.must_be_admin();
  if action is null or action not in ('block', 'unblock', 'admin', 'member', 'remove') or jsonb_typeof(ids) <> 'array' or jsonb_array_length(ids) > 200 then raise exception 'bad_role'; end if;
  select coalesce(array_agg(distinct x::uuid), '{}') into list from jsonb_array_elements_text(ids) x where x is not null and (me is null or x::uuid <> me);
  if action in ('block', 'unblock') then
    update public.profiles set blocked = (action = 'block') where user_id = any (list); get diagnostics n = row_count;
  elsif action in ('admin', 'member') then
    update public.profiles set is_admin = (action = 'admin') where user_id = any (list); get diagnostics n = row_count;
  else
    for one in select p.user_id from public.profiles p where p.user_id = any (list) and not p.is_admin loop
      n := n + public.admin_remove_users(one);
    end loop;
  end if;
  return n;
end $$;
