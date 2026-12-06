-- The picture a friend link shows in messengers: the inviter's hero, aura and stats, drawn in the inviter's browser and kept here as a PNG.
create table public.invite_cards (
  user_id uuid primary key references public.users (id) on delete cascade,
  png bytea not null,
  updated_at timestamptz not null default now()
);
