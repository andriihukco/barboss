-- A real player behind the counter serves a real guest. The guest's money is already in the till (buy_item), so the wage comes out of
-- it with no second bill and never exceeds what the guest paid: two accounts serving each other cannot make money.
insert into public.rewards (kind, amount, cooldown, daily)
  select 'tend_' || split_part(kind, '_', 2), amount, cooldown, daily from public.rewards where kind in ('serve_perfect', 'serve_ok');

create function public.tend_pay(kind text, drink text) returns int language plpgsql as $$
declare r public.rewards; h public.house; bill int; pay int; today int;
begin
  select * into r from public.rewards w where w.kind = tend_pay.kind and w.kind like 'tend\_%';
  select price into bill from public.catalog c where c.id = tend_pay.drink;
  if r.kind is null or bill is null then return 0; end if;
  select count(*) into today from public.reward_log l where l.user_id = public.me() and l.kind = r.kind and l.at > now() - interval '1 day';
  if today >= r.daily then return 0; end if;
  h := public.house_open();
  pay := greatest(0, least(h.till, bill, round(r.amount * public.house_rate(h.till))))::int;
  update public.profiles set wallet = wallet + pay, last_reward = last_reward || jsonb_build_object(r.kind, now())
  where user_id = public.me() and not blocked and coalesce((last_reward ->> r.kind)::timestamptz, '-infinity') < now() - r.cooldown;
  if not found then return 0; end if;
  insert into public.reward_log (user_id, kind) values (public.me(), r.kind);
  update public.house set till = till - pay, wages = wages + pay;
  return pay;
end $$;
