-- The lounge television: the YouTube links the admin chose, and whether it plays. Only the server reads and writes it.
create table public.bar_tv (
  one boolean primary key default true check (one),
  enabled boolean not null default true,
  links text[] not null default '{}' check (cardinality(links) <= 100),
  updated_at timestamptz not null default now()
);
insert into public.bar_tv (one) values (true);
alter table public.bar_tv enable row level security;
