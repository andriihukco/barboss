-- Playing a song on the piano pays a little, by how cleanly it was played. Only the server says so: it has watched the notes (see halls.ts).
insert into public.rewards values ('piano_ok', 12, '60 seconds'), ('piano_good', 25, '60 seconds'), ('piano_perfect', 40, '60 seconds') on conflict do nothing;
