-- Christmas songs are ordered in the music machine like hits, with numbers 101 and up (src/game/carols.ts).
alter table public.paid_songs drop constraint paid_songs_hit_check;
alter table public.paid_songs add constraint paid_songs_hit_check check (hit between 1 and 199);
create or replace function public.order_song(hit int, price int) returns jsonb language plpgsql as $$
declare p public.profiles; s bigint;
begin
  if order_song.hit is null or order_song.hit not between 1 and 199 or order_song.price is null or order_song.price not between 1 and 1000 then raise exception 'bad_song'; end if;
  update public.profiles set wallet = wallet - order_song.price
  where user_id = public.me() and wallet >= order_song.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  insert into public.paid_songs (user_id, hit, price) values (public.me(), order_song.hit, order_song.price) returning id into s;
  return to_jsonb(p) || jsonb_build_object('song', s);
end $$;
