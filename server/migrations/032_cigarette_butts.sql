-- Where a smoker leaves the butt changes their aura: in an urn +2, on the street -5.
-- One butt per lit cigarette: lighting one (use_item 'cigarettes') stamps cig_lit, dropping the butt clears it.
-- Cigarettes are cheap, so the urn pays only for a cigarette that has burned at least 30 seconds, and at most 5 times a day.
-- Whether the player stood by an urn is checked by the server (server/social.ts) from where the hall last saw them.

alter table public.profiles add column cig_lit timestamptz;

create table public.butts (
  user_id uuid not null references public.users (id) on delete cascade,
  place text not null check (place in ('bin', 'street')),
  aura int not null,
  at timestamptz not null default now()
);
create index on public.butts (user_id, at);

create or replace function public.use_item(stock text) returns public.profiles language plpgsql as $$
declare p public.profiles;
begin
  update public.profiles set
    cigarettes = cigarettes - (use_item.stock = 'cigarettes')::int,
    snack = snack - (use_item.stock = 'snack')::int,
    coffee = coffee - (use_item.stock = 'coffee')::int,
    pet_food = pet_food - (use_item.stock = 'pet_food')::int,
    cig_lit = case when use_item.stock = 'cigarettes' then now() else cig_lit end
  where user_id = public.me()
    and case use_item.stock when 'cigarettes' then cigarettes when 'snack' then snack when 'coffee' then coffee when 'pet_food' then pet_food else 0 end > 0
  returning * into p;
  if not found then raise exception 'no_stock'; end if;
  return p;
end $$;

create function public.drop_butt(place text) returns jsonb language plpgsql as $$
declare p public.profiles; delta int; total int; why text;
begin
  if drop_butt.place not in ('bin', 'street') then raise exception 'no_place'; end if;
  select * into p from public.profiles where user_id = public.me() and not blocked for update;
  if not found then raise exception 'no_auth'; end if;
  -- A cigarette burns out in three minutes; twenty is room for a slow smoker, not for saving butts up.
  if p.cig_lit is null or p.cig_lit < now() - interval '20 minutes' then raise exception 'no_butt'; end if;
  why := case
    when drop_butt.place = 'street' then 'street'
    when p.cig_lit > now() - interval '30 seconds' then 'early'
    when (select count(*) from public.butts b where b.user_id = public.me() and b.place = 'bin' and b.aura > 0 and b.at > now() - interval '24 hours') >= 5 then 'limit'
    else 'bin' end;
  delta := case why when 'street' then -5 when 'bin' then 2 else 0 end;
  update public.profiles set aura = greatest(0, aura + delta), cig_lit = null where user_id = public.me() returning aura into total;
  insert into public.butts (user_id, place, aura) values (public.me(), drop_butt.place, delta);
  return jsonb_build_object('aura', total, 'delta', delta, 'why', why);
end $$;
