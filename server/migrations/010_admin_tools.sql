-- A badge for admins in the world, and a way to send players back to the very start of the game.
alter table public.profiles add column is_admin boolean not null default false;

/* One player, or every player when `target` is null (admins are kept). Whoever has ad bids keeps the user row, so the money history stays; their game is wiped. */
create function public.admin_remove_users(target uuid) returns int language plpgsql as $$
declare ids uuid[]; n int;
begin
  perform public.must_be_admin();
  select coalesce(array_agg(u.id), '{}') into ids from public.users u left join public.profiles p on p.user_id = u.id
   where (admin_remove_users.target is null and not coalesce(p.is_admin, false)) or u.id = admin_remove_users.target;
  n := coalesce(array_length(ids, 1), 0);
  delete from public.sessions where user_id = any (ids);
  delete from public.visits where user_id = any (ids);
  delete from public.aura_gifts g where g.giver = any (ids) or g.target = any (ids);
  delete from public.ad_viewers where user_id = any (ids);
  delete from public.profiles where user_id = any (ids);
  delete from public.users u where u.id = any (ids) and not exists (select 1 from public.ad_bids b where b.user_id = u.id);
  return n;
end $$;
