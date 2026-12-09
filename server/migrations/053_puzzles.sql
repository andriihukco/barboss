-- Eight puzzles played alone. The server keeps each one and calls puzzle_done when it ends; a browser cannot.
insert into public.rewards (kind, amount, cooldown, daily) values ('puzzle', 30, '60 seconds', 5);

alter table public.scores drop constraint scores_game_check;
alter table public.scores add constraint scores_game_check check (game in ('ttt', 'four', 'pool', 'hockey', 'dice', 'pinball', 'catch', 'snake', 'chess', 'checkers', 'reversi', 'gomoku', 'sea', 'kalah', 'hex',
  'daily', 'sudoku', 'mines', 'merge', 'nono', 'fifteen', 'anagram', 'sprint'));

-- The days a player solved the word of the day: one a day, and the record is how many.
create table public.puzzle_days (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  game text not null,
  day date not null,
  primary key (user_id, game, day)
);
alter table public.puzzle_days enable row level security;

create function public.puzzle_done(game text, score int, win boolean, day date default null) returns int language plpgsql as $$
declare total int := puzzle_done.score;
begin
  if puzzle_done.day is not null then
    insert into public.puzzle_days (user_id, game, day) values (public.me(), puzzle_done.game, puzzle_done.day) on conflict do nothing;
    if not found then return 0; end if;
    select count(*) into total from public.puzzle_days d where d.user_id = public.me() and d.game = puzzle_done.game;
  end if;
  if total > 0 then
    insert into public.scores as s (game, user_id, best) values (puzzle_done.game, public.me(), total)
    on conflict on constraint scores_pkey do update set best = excluded.best, at = now() where s.best < excluded.best;
  end if;
  if puzzle_done.win then return public.prize('puzzle'); end if;
  return 0;
end $$;
