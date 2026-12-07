-- The officer at the zebra only warns now: crossing on red takes no aura and no money.
create or replace function public.fine_crossing() returns jsonb language plpgsql as $$
declare p public.profiles;
begin
  select * into p from public.profiles where user_id = public.me() and not blocked;
  if not found then raise exception 'no_auth'; end if;
  return jsonb_build_object('aura', p.aura, 'delta', 0, 'why', 'warn');
end $$;
