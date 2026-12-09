-- Mending the beer pump (src/game/pump.ts): paid by the game server only, to whoever carried a part; three times a day at most.
insert into public.rewards (kind, amount, cooldown, daily) values ('pump_fix', 120, interval '25 minutes', 3);
