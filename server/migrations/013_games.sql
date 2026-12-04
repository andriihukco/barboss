-- Games: prizes for matches between people, and boards of records. Only the server says who won a match.
insert into public.rewards values ('pool_win', 60, '60 seconds'), ('hockey_win', 45, '60 seconds');

create table public.scores (
  game text not null check (game in ('ttt', 'four', 'pool', 'hockey', 'pinball', 'catch', 'snake')),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  best int not null, -- points, or matches won
  at timestamptz not null default now(),
  primary key (game, user_id)
);
create index scores_top on public.scores (game, best desc, at);

-- A game on a machine that is being played right now: one per player.
create table public.arcade_runs (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  game text not null,
  started_at timestamptz not null default now()
);

-- The prize, or 0 when the same one was paid a moment ago.
create function public.prize(kind text) returns int language plpgsql as $$
declare n int;
begin
  perform set_config('app.fn', 'claim_reward', true), set_config('app.note', prize.kind, true);
  perform public.claim_reward(prize.kind);
  select amount into n from public.rewards r where r.kind = prize.kind;
  return n;
exception when raise_exception then return 0;
end $$;

-- Called by the game server only, never by a browser.
create function public.match_won(game text) returns int language plpgsql as $$
begin
  insert into public.scores as s (game, user_id, best) values (match_won.game, public.me(), 1)
  on conflict on constraint scores_pkey do update set best = s.best + 1, at = now();
  return public.prize(match_won.game || '_win');
end $$;

create function public.arcade_start(game text) returns jsonb language plpgsql as $$
declare r public.arcade_runs;
begin
  if arcade_start.game is null or arcade_start.game not in ('pinball', 'catch', 'snake') then raise exception 'no_game'; end if;
  insert into public.arcade_runs as a (user_id, game) values (public.me(), arcade_start.game)
  on conflict (user_id) do update set id = gen_random_uuid(), game = excluded.game, started_at = now() returning * into r;
  return jsonb_build_object('run', r.id);
end $$;

-- The machine runs in the browser, so the server checks what it can: one result per game, and no faster than anybody can play.
create function public.arcade_finish(run uuid, score int) returns jsonb language plpgsql as $$
declare r public.arcade_runs; rate int; goal int; won int := 0;
begin
  delete from public.arcade_runs a where a.user_id = public.me() and a.id = run returning * into r;
  if not found then raise exception 'no_game'; end if;
  rate := case r.game when 'pinball' then 3000 else 4 end;
  goal := case r.game when 'pinball' then 30000 when 'catch' then 20 else 12 end;
  if score is null or score < 0 or score > rate * (extract(epoch from now() - r.started_at) + 1) then raise exception 'bad_score'; end if;
  if score > 0 then
    insert into public.scores as s (game, user_id, best) values (r.game, public.me(), score)
    on conflict on constraint scores_pkey do update set best = excluded.best, at = now() where s.best < excluded.best;
  end if;
  if score >= goal then won := public.prize('arcade'); end if;
  return jsonb_build_object('prize', won);
end $$;

create function public.leaderboard(game text) returns jsonb language sql stable as $$
  with t as (
    select coalesce(p.nick, 'Гість') as nick, s.best, s.user_id = public.me() as me, row_number() over (order by s.best desc, s.at) as place
    from public.scores s join public.profiles p using (user_id) where s.game = leaderboard.game and not p.blocked
  )
  select coalesce(jsonb_agg(to_jsonb(t) order by place), '[]') from t where place <= 10 or me
$$;
