-- Prizes for the company tables: the first player out in Дурак, every player of the winning team in «Поясни слово».
-- Paid only by the server through match_won, which also counts wins for the board of records.
insert into public.rewards values ('durak_win', 40, '60 seconds'), ('words_win', 30, '60 seconds');
