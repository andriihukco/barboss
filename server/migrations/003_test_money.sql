-- Play money for the cash machine while no payment service is connected. The server only offers this on a developer's computer.
create function public.top_up(amount int) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  if amount is null or amount not in (200, 500, 1000) then raise exception 'bad_amount'; end if;
  update public.profiles set wallet = wallet + amount where user_id = public.me() and not blocked returning * into p;
  if not found then raise exception 'no_auth'; end if;
  return p;
end $$;
