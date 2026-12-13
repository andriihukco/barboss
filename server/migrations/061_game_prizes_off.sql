-- Prizes for games are switched off for now: a win, a record or a solved puzzle pays nothing, but wins and records still count.
-- Only kinds that belong to the games of the launcher stop: serving, tending, dishes, karaoke, piano and the raid pay as before.
-- To pay again, a later migration makes `prizes_on` return true.
create function public.prizes_on() returns boolean language sql immutable as $$ select false $$;

create or replace function public.prize(kind text) returns int language plpgsql as $$
declare n int;
begin
  if not public.prizes_on() and (prize.kind ~ '_win$' and prize.kind <> 'round_win' or prize.kind in ('puzzle', 'arcade')) then return 0; end if;
  perform set_config('app.fn', 'claim_reward', true), set_config('app.note', prize.kind, true);
  perform public.claim_reward(prize.kind);
  select amount into n from public.rewards r where r.kind = prize.kind;
  return n;
exception when raise_exception then return 0;
end $$;

-- A win counts on the board of wins (and against the same rival) whether or not it paid.
create or replace function public.match_won(game text, rival uuid default null) returns int language plpgsql as $$
declare n int;
begin
  if rival is not null and (select count(*) from public.rival_wins w where w.winner = public.me() and w.loser = rival and w.at > now() - interval '1 day') >= 3 then return 0; end if;
  n := public.prize(match_won.game || '_win');
  if n > 0 or not public.prizes_on() then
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
