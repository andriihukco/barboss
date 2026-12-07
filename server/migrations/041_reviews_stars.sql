-- The guest book is open to every player with a hero (no 10-minute wait), and it rates only in stars.
-- Earlier entries on other scales keep their number and are shown as stars.
update public.guestbook set scale = 'star' where scale <> 'star';

create or replace function public.leave_review(scale text, rating int, note text) returns jsonb language plpgsql as $$
declare p public.profiles; n text := btrim(coalesce(leave_review.note, ''));
begin
  if leave_review.scale is distinct from 'star' or leave_review.rating is null or leave_review.rating not between 1 and 5 then raise exception 'bad_review'; end if;
  if char_length(n) > 140 then raise exception 'bad_review'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked;
  if not found then raise exception 'no_auth'; end if;
  if p.nick is null then raise exception 'review_new'; end if;
  insert into public.guestbook (user_id, scale, rating, note) values (public.me(), 'star', leave_review.rating, n)
  on conflict (user_id) do update set scale = 'star', rating = excluded.rating, note = excluded.note, at = now();
  return public.guest_reviews();
end $$;
