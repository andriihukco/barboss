-- The music machine sells songs for play money only. The price comes from the server; the wallet is charged here, in one step with the order.
create table public.paid_songs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  hit int not null check (hit between 1 and 100),
  price int not null check (price > 0),
  refunded boolean not null default false,
  created_at timestamptz not null default now()
);
create index paid_songs_user on public.paid_songs (user_id, id desc);
alter table public.paid_songs enable row level security;

create function public.order_song(hit int, price int) returns jsonb language plpgsql as $$
declare p public.profiles; s bigint;
begin
  if order_song.hit is null or order_song.hit not between 1 and 100 or order_song.price is null or order_song.price not between 1 and 1000 then raise exception 'bad_song'; end if;
  update public.profiles set wallet = wallet - order_song.price
  where user_id = public.me() and wallet >= order_song.price and not blocked returning * into p;
  if not found then raise exception 'no_money'; end if;
  insert into public.paid_songs (user_id, hit, price) values (public.me(), order_song.hit, order_song.price) returning id into s;
  return to_jsonb(p) || jsonb_build_object('song', s);
end $$;

-- Only the server calls this, when a paid song could not be put in the playlist: the money comes back once.
create function public.refund_song(song bigint) returns jsonb language plpgsql as $$
declare s public.paid_songs; p public.profiles;
begin
  update public.paid_songs set refunded = true where id = refund_song.song and user_id = public.me() and not refunded returning * into s;
  if not found then raise exception 'no_song'; end if;
  update public.profiles set wallet = wallet + s.price where user_id = s.user_id returning * into p;
  return to_jsonb(p);
end $$;
