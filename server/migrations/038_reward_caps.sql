-- Limits against farming: a daily cap for every kind of reward, a limit on wins against the same rival, and arcade records that cannot be made up.

alter table public.rewards add column daily int not null default 30;
update public.rewards set daily = 5 where kind = 'arcade';
-- The piano is judged by the server note by note, so its cap is only a roof.
update public.rewards set daily = 100 where kind like 'piano%';

-- Every paid claim, for the daily count. Old rows are removed as new ones arrive.
create table public.reward_log (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  kind text not null,
  at timestamptz not null default now()
);
create index reward_log_day on public.reward_log (user_id, kind, at);

-- Who beat whom in a paid match, so the same pair cannot trade wins all day.
create table public.rival_wins (
  winner uuid not null references public.profiles (user_id) on delete cascade,
  loser uuid not null references public.profiles (user_id) on delete cascade,
  at timestamptz not null default now()
);
create index rival_wins_pair on public.rival_wins (winner, loser, at);

-- Same as before (012_house.sql), plus the daily cap.
create or replace function public.claim_reward(kind text) returns public.profiles language plpgsql as $$
declare r public.rewards; p public.profiles; h public.house; pay int; n int := 0; guest int := 0; today int;
begin
  select * into r from public.rewards w where w.kind = claim_reward.kind;
  if not found then raise exception 'no_reward'; end if;
  select count(*) into today from public.reward_log l where l.user_id = public.me() and l.kind = r.kind and l.at > now() - interval '1 day';
  if today >= r.daily then raise exception 'daily_cap'; end if;
  pay := r.amount;
  if r.kind in ('dishes', 'serve_perfect', 'serve_ok') then
    h := public.house_open();
    if r.kind = 'dishes' then
      n := least(4, h.dirty);
      if n = 0 then raise exception 'no_dirty'; end if;
      pay := r.amount * n / 4;
    else
      guest := case r.kind when 'serve_perfect' then 120 else 70 end; -- the served guest's bill
    end if;
    pay := least(h.till + guest, round(pay * public.house_rate(h.till)))::int;
  end if;
  update public.profiles set wallet = wallet + pay, last_reward = last_reward || jsonb_build_object(r.kind, now())
  where user_id = public.me() and not blocked and coalesce((last_reward ->> r.kind)::timestamptz, '-infinity') < now() - r.cooldown
  returning * into p;
  if not found then raise exception 'too_fast'; end if;
  insert into public.reward_log (user_id, kind) values (public.me(), r.kind);
  delete from public.reward_log l where l.user_id = public.me() and l.at < now() - interval '2 days';
  if h.one then
    update public.house set till = till + guest - pay, sold = sold + guest, wages = wages + pay, washed = washed + n,
      dirty = least(glasses, dirty - n + (guest > 0)::int), touched = case when n > 0 then now() else touched end;
  end if;
  return p;
end $$;

-- Called by the game server only. The winner is paid, and "matches won" counts only a paid win; at most 3 paid wins a day against one rival.
drop function public.match_won(text);
create function public.match_won(game text, rival uuid default null) returns int language plpgsql as $$
declare n int;
begin
  if rival is not null and (select count(*) from public.rival_wins w where w.winner = public.me() and w.loser = rival and w.at > now() - interval '1 day') >= 3 then return 0; end if;
  n := public.prize(match_won.game || '_win');
  if n > 0 then
    insert into public.scores as s (game, user_id, best) values (match_won.game, public.me(), 1)
    on conflict on constraint scores_pkey do update set best = s.best + 1, at = now();
    if rival is not null then
      insert into public.rival_wins (winner, loser) values (public.me(), rival);
      delete from public.rival_wins w where w.winner = public.me() and w.at < now() - interval '2 days';
    end if;
  end if;
  return n;
end $$;

-- The machine runs in the browser, so the server checks what it can: one result per game, no faster than anybody can play,
-- and no record above one and a half times the best on the board (with a floor for an empty board). Until the server can replay a game,
-- this and the arcade's daily prize cap are the limit on made-up scores.
create or replace function public.arcade_finish(run uuid, score int) returns jsonb language plpgsql as $$
declare r public.arcade_runs; rate int; goal int; roof int; top int; won int := 0;
begin
  delete from public.arcade_runs a where a.user_id = public.me() and a.id = run returning * into r;
  if not found then raise exception 'no_game'; end if;
  rate := case r.game when 'pinball' then 1000 else 4 end; -- points a second; a real game of pinball averages a few hundred
  goal := case r.game when 'pinball' then 30000 when 'catch' then 20 else 12 end;
  select coalesce(max(s.best), 0) into top from public.scores s where s.game = r.game;
  roof := greatest(goal * 3, top * 3 / 2);
  if score is null or score < 0 or score > rate * (extract(epoch from now() - r.started_at) + 1) or score > roof then raise exception 'bad_score'; end if;
  if score > 0 then
    insert into public.scores as s (game, user_id, best) values (r.game, public.me(), score)
    on conflict on constraint scores_pkey do update set best = excluded.best, at = now() where s.best < excluded.best;
  end if;
  if score >= goal then won := public.prize('arcade'); end if;
  return jsonb_build_object('prize', won);
end $$;
