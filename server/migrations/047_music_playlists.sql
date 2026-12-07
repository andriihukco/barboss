-- All music comes from the admin's library now: the built-in hits, carols and bundled tracks are gone.
-- Playlists are the admin's named lists of library songs (for example «Різдво»). They sit first in the music machine and the karaoke,
-- in the admin's order, and the bar can play one of them when nobody has paid.
create table public.library_playlists (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 40),
  -- Library song ids, in the order they play.
  songs bigint[] not null default '{}' check (cardinality(songs) <= 300),
  position int not null default 0,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.library_playlists enable row level security;

-- The bar's own music may follow one playlist.
alter table public.bar_playlist add column playlist bigint references public.library_playlists (id) on delete set null;
alter table public.bar_playlist drop constraint bar_playlist_mode_check;
alter table public.bar_playlist add constraint bar_playlist_mode_check check (mode in ('all', 'list', 'loop', 'playlist'));

-- Only library songs can be ordered (100000 + the song's id). Old paid songs keep their numbers for the history.
create or replace function public.order_song(hit int, price int) returns jsonb language plpgsql as $$
declare p public.profiles; s bigint;
begin
  if order_song.hit is null or order_song.hit < 100000 or order_song.price is null or order_song.price not between 1 and 1000 then raise exception 'bad_song'; end if;
  update public.profiles set wallet = wallet - order_song.price
  where user_id = public.me() and wallet >= order_song.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  insert into public.paid_songs (user_id, hit, price) values (public.me(), order_song.hit, order_song.price) returning id into s;
  return to_jsonb(p) || jsonb_build_object('song', s);
end $$;
