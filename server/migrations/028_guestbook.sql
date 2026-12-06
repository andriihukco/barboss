-- The guest book in the consumer corner: one entry per player, rated on one of five bar scales (1 to 5) with an optional short note.
-- Who writes, the time and the nickname are decided here; the browser only says the scale, the rating and the note.
create table public.guestbook (
  user_id uuid primary key references public.users (id) on delete cascade,
  scale text not null check (scale in ('glass', 'star', 'cherry', 'chili', 'lime')),
  rating int not null check (rating between 1 and 5),
  note text not null default '' check (char_length(note) <= 140),
  at timestamptz not null default now()
);
create index on public.guestbook (at desc);

/* Write or replace my entry. Needs a nickname and 10 minutes of play, like giving aura, so a fresh account cannot flood the book. */
create function public.leave_review(scale text, rating int, note text) returns jsonb language plpgsql as $$
declare p public.profiles; n text := btrim(coalesce(leave_review.note, ''));
begin
  if leave_review.scale is null or leave_review.scale not in ('glass', 'star', 'cherry', 'chili', 'lime') or leave_review.rating is null or leave_review.rating not between 1 and 5 then raise exception 'bad_review'; end if;
  if char_length(n) > 140 then raise exception 'bad_review'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked;
  if not found then raise exception 'no_auth'; end if;
  if p.nick is null or p.created_at > now() - interval '10 minutes' then raise exception 'review_new'; end if;
  insert into public.guestbook (user_id, scale, rating, note) values (public.me(), leave_review.scale, leave_review.rating, n)
  on conflict (user_id) do update set scale = excluded.scale, rating = excluded.rating, note = excluded.note, at = now();
  return public.guest_reviews();
end $$;

/* Take my entry out of the book. */
create function public.withdraw_review() returns jsonb language plpgsql as $$
begin
  delete from public.guestbook where user_id = public.me();
  return public.guest_reviews();
end $$;

/* The newest 40 entries, how many there are and their mean rating (every scale runs 1 to 5, so they can be averaged). Blocked players are hidden. */
create function public.guest_reviews() returns jsonb language sql stable as $$
  with g as (select g.*, coalesce(p.nick, 'Гість') as nick from public.guestbook g join public.profiles p using (user_id) where not p.blocked)
  select jsonb_build_object(
    'count', (select count(*) from g),
    'avg', (select coalesce(round(avg(rating), 1), 0) from g),
    'entries', coalesce((select jsonb_agg(jsonb_build_object('nick', nick, 'scale', scale, 'rating', rating, 'note', note, 'at', at, 'me', user_id = public.me()) order by at desc) from (select * from g order by at desc limit 40) t), '[]'),
    'mine', (select jsonb_build_object('scale', scale, 'rating', rating, 'note', note) from g where user_id = public.me())
  )
$$;
