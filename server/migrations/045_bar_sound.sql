-- The admin's switches for the whole hall: the bar's own music on or off (paid songs always play), and how loud the music is for everybody.
alter table public.bar_playlist add column playing boolean not null default true;
alter table public.bar_playlist add column volume int not null default 100 check (volume between 0 and 100);
