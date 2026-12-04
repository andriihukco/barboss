-- Saving an account: a player can attach an e-mail address to their anonymous user and come back to the same hero from any device.
alter table public.users add column email text, add column email_at timestamptz;
create unique index users_email_key on public.users (lower(email));

-- One pending 6-digit code per address. Only a hash is stored; it expires quickly and allows few tries.
create table public.email_codes (
  email text primary key,
  code bytea not null,
  user_id uuid not null references public.users (id) on delete cascade,
  expires_at timestamptz not null,
  tries int not null default 0,
  sent_at timestamptz not null default now()
);
alter table public.email_codes enable row level security;
