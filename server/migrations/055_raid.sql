-- A raid pays 80 for getting out alive: at most 5 a day, one every 15 minutes. Only the server asks for it (it has seen the raid).
insert into public.rewards (kind, amount, cooldown, daily) values ('raid_exit', 80, interval '15 minutes', 5);
