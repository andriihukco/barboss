-- The officer at the zebra fines a player who stands on it against the red light: 3 aura, and not again within a minute.
-- The server has already checked the place, the light and the officer's distance (server/social.ts); this only takes the aura and keeps the cooldown.
alter table public.profiles add column fined_at timestamptz;

create function public.fine_crossing() returns jsonb language plpgsql as $$
declare p public.profiles; total int;
begin
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  if p.fined_at is not null and p.fined_at > now() - interval '60 seconds' then
    return jsonb_build_object('aura', p.aura, 'delta', 0, 'why', 'cooldown');
  end if;
  update public.profiles set aura = greatest(0, aura - 3), fined_at = now() where user_id = public.me() returning aura into total;
  return jsonb_build_object('aura', total, 'delta', case when p.aura >= 3 then -3 else -p.aura end, 'why', 'fine');
end $$;
