-- Prizes for the second set of company games. Only the server pays them, when it has seen the game end.
insert into public.rewards (kind, amount, cooldown, daily) values
  ('codes_win', 35, '60 seconds', 30), ('quiz_win', 35, '60 seconds', 30), ('cities_win', 30, '60 seconds', 30),
  ('spy_win', 35, '60 seconds', 30), ('hang_win', 25, '60 seconds', 30), ('who_win', 25, '60 seconds', 30),
  ('jest_win', 30, '60 seconds', 30), ('bluff_win', 35, '60 seconds', 30), ('shed_win', 35, '60 seconds', 30);
