-- Where a player stood when they last left the bar, so the next visit starts there. Written by the server from the position it already
-- validated for the hall (never from a client request), read back to the player through my_profile.
alter table public.profiles add column last_spot jsonb;
