-- Seven board games for two. The server keeps each board; the winner gets a prize from the bar, as in the other games for two.
insert into public.rewards (kind, amount, cooldown, daily) values
  ('chess_win', 60, '60 seconds', 10), ('checkers_win', 50, '60 seconds', 10), ('reversi_win', 40, '60 seconds', 10), ('gomoku_win', 40, '60 seconds', 10),
  ('sea_win', 40, '60 seconds', 10), ('kalah_win', 35, '60 seconds', 10), ('hex_win', 35, '60 seconds', 10);

alter table public.scores drop constraint scores_game_check;
alter table public.scores add constraint scores_game_check check (game in ('ttt', 'four', 'pool', 'hockey', 'dice', 'pinball', 'catch', 'snake', 'chess', 'checkers', 'reversi', 'gomoku', 'sea', 'kalah', 'hex'));

-- Same as 046_dice_match.sql, with the board games on the board of matches won.
create or replace function public.match_won(game text, rival uuid default null) returns int language plpgsql as $$
declare n int;
begin
  if rival is not null and (select count(*) from public.rival_wins w where w.winner = public.me() and w.loser = rival and w.at > now() - interval '1 day') >= 3 then return 0; end if;
  n := public.prize(match_won.game || '_win');
  if n > 0 then
    if match_won.game in ('ttt', 'four', 'pool', 'hockey', 'dice', 'chess', 'checkers', 'reversi', 'gomoku', 'sea', 'kalah', 'hex') then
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
