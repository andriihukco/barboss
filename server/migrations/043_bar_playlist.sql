-- What the music machine plays when nobody has paid: every song shuffled (as before), the admin's own list in order, or one song on repeat.
create table public.bar_playlist (
  one boolean primary key default true check (one),
  mode text not null default 'all' check (mode in ('all', 'list', 'loop')),
  -- Library song ids, in the order they play. For 'loop' only the first counts.
  songs bigint[] not null default '{}' check (cardinality(songs) <= 200),
  updated_at timestamptz not null default now()
);
insert into public.bar_playlist (one) values (true);
alter table public.bar_playlist enable row level security;
