-- The board of "matches won" holds the four games for two. The company tables (durak, words) are paid through the same function,
-- so a win there must not try to write a row the board cannot hold.
create or replace function public.match_won(game text, rival uuid default null) returns int language plpgsql as $$
declare n int;
begin
  if rival is not null and (select count(*) from public.rival_wins w where w.winner = public.me() and w.loser = rival and w.at > now() - interval '1 day') >= 3 then return 0; end if;
  n := public.prize(match_won.game || '_win');
  if n > 0 then
    if match_won.game in ('ttt', 'four', 'pool', 'hockey') then
      insert into public.scores as s (game, user_id, best) values (match_won.game, public.me(), 1)
      on conflict on constraint scores_pkey do update set best = s.best + 1, at = now();
    end if;
    if rival is not null then
      insert into public.rival_wins (winner, loser) values (public.me(), rival);
      delete from public.rival_wins w where w.winner = public.me() and w.at < now() - interval '2 days';
    end if;
  end if;
  return n;
end $$;
