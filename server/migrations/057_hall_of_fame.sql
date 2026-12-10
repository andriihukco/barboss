-- The hall of fame on the walls of the stair hall: the eight players with the most aura of all time, with their hero, and the best result each has in any game.
-- Public by design, as the guest list is: only a nickname, a look and numbers. Blocked players and players without a nickname are left out.
create function public.hall_of_fame() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(t order by t.place), '[]'::jsonb) from (
    select row_number() over (order by p.aura desc, p.created_at) as place, p.nick, p.aura, p.vip, p.appearance as look, p.created_at::date as since, b.game, b.best
    from public.profiles p
    left join lateral (select s.game, s.best from public.scores s where s.user_id = p.user_id order by s.best desc limit 1) b on true
    where p.nick is not null and not p.blocked and p.aura > 0
    order by p.aura desc, p.created_at limit 8
  ) t
$$;
