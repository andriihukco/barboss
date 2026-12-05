-- Admin rework: a library of 10 hall plans, rooms that open as the player base grows, people with roles, and real stats.

-- Ten plan designs. Slot 0 starts as the plan that is live today, so nothing changes when this is applied.
create table public.plan_library (
  slot int primary key check (slot between 0 and 9),
  name text not null default '' check (char_length(name) <= 40),
  config jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.plan_library (slot, name, config)
select g, 'План ' || (g + 1),
  case when g = 0 then (select config from public.plan_settings where one)
       else '{"version":1,"removed":[],"moved":{},"swapped":{},"added":[],"doors":{}}'::jsonb end
from generate_series(0, 9) g;
alter table public.plan_library enable row level security;

-- Which plan each room shows, and from how many players it opens. While `enabled` is false every room is open
-- and shows its plan, so the rooms behave as before.
create table public.growth_settings (
  one boolean primary key default true check (one),
  enabled boolean not null default false,
  rooms jsonb not null default '[{"room":"hall","at":0,"plan":0},{"room":"games","at":25,"plan":0},{"room":"lounge","at":75,"plan":0}]'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.growth_settings default values;
alter table public.growth_settings enable row level security;

create function public.admin_plans_get() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  return jsonb_build_object(
    'plans', (select jsonb_agg(jsonb_build_object('slot', l.slot, 'name', l.name, 'config', l.config) order by l.slot) from public.plan_library l),
    'growth', (select jsonb_build_object('enabled', g.enabled, 'rooms', g.rooms) from public.growth_settings g where g.one),
    'players', (select count(*) from public.profiles where not blocked));
end $$;

create function public.admin_plan_save(slot int, name text, config jsonb) returns jsonb language plpgsql as $$
declare saved jsonb;
begin
  perform public.must_be_admin();
  if jsonb_typeof(admin_plan_save.config) <> 'object' or admin_plan_save.slot not between 0 and 9 then raise exception 'bad_plan'; end if;
  update public.plan_library l set name = left(coalesce(nullif(trim(admin_plan_save.name), ''), 'План ' || (admin_plan_save.slot + 1)), 40), config = admin_plan_save.config, updated_at = now()
   where l.slot = admin_plan_save.slot
   returning jsonb_build_object('slot', l.slot, 'name', l.name, 'config', l.config) into saved;
  return saved;
end $$;

create function public.admin_growth_set(enabled boolean, rooms jsonb) returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  if enabled is null or jsonb_typeof(admin_growth_set.rooms) <> 'array' then raise exception 'bad_growth'; end if;
  update public.growth_settings g set enabled = admin_growth_set.enabled, rooms = admin_growth_set.rooms, updated_at = now() where g.one;
  return (select jsonb_build_object('enabled', g.enabled, 'rooms', g.rooms) from public.growth_settings g where g.one);
end $$;

-- The old single-plan call keeps working (the tests and any old tab use it): it writes plan 1 of the library as well.
create or replace function public.admin_plan_set(config jsonb) returns jsonb language plpgsql as $$
declare saved jsonb;
begin
  perform public.must_be_admin();
  if jsonb_typeof(admin_plan_set.config) <> 'object' then raise exception 'bad_plan'; end if;
  update public.plan_library set config = admin_plan_set.config, updated_at = now() where slot = 0;
  update public.plan_settings set config = admin_plan_set.config, updated_at = now()
   where one returning plan_settings.config into saved;
  return saved;
end $$;

-- A role is the `is_admin` flag of a profile. The server lets such a player into the panel without the shared password.
create function public.admin_set_role(id uuid, admin boolean) returns void language plpgsql as $$
begin
  perform public.must_be_admin();
  if admin is null then raise exception 'bad_role'; end if;
  update public.profiles set is_admin = admin_set_role.admin where user_id = admin_set_role.id;
  if not found then raise exception 'no_player'; end if;
end $$;

-- Players, guests (no e-mail yet) and admins in one list. kind: all, registered, guest, admin, blocked.
create function public.admin_people(search text, kind text, page int) returns jsonb language plpgsql as $$
declare pattern text := '%' || replace(replace(coalesce(search, ''), '%', ''), '_', '') || '%';
begin
  perform public.must_be_admin();
  return jsonb_build_object(
    'total', (select count(*) from public.profiles p join public.users u on u.id = p.user_id
               where coalesce(p.appearance ->> 'name', '') ilike pattern
                 and case coalesce(kind, 'all') when 'registered' then u.email is not null when 'guest' then u.email is null
                       when 'admin' then p.is_admin when 'blocked' then p.blocked else true end),
    'rows', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from (
      select p.user_id id, coalesce(p.appearance ->> 'name', '') as name, p.wallet, p.blocked, p.is_admin, (u.email is not null) as registered,
             p.created_at, p.seen_at, (select count(*) from public.visits v where v.user_id = p.user_id) as visits
        from public.profiles p join public.users u on u.id = p.user_id
       where coalesce(p.appearance ->> 'name', '') ilike pattern
         and case coalesce(kind, 'all') when 'registered' then u.email is not null when 'guest' then u.email is null
               when 'admin' then p.is_admin when 'blocked' then p.blocked else true end
       order by p.seen_at desc limit 50 offset greatest(page, 0) * 50) r));
end $$;

-- Numbers that explain how the bar is doing: who comes, who stays, who pays.
create function public.admin_stats() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  return jsonb_build_object(
    'players', (select count(*) from public.profiles),
    'registered', (select count(*) from public.users where email is not null),
    'admins', (select count(*) from public.profiles where is_admin),
    'blocked', (select count(*) from public.profiles where blocked),
    'new_today', (select count(*) from public.profiles where created_at > now() - interval '24 hours'),
    'new_week', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'active_today', (select count(*) from public.profiles where seen_at > now() - interval '24 hours'),
    'active_week', (select count(*) from public.profiles where seen_at > now() - interval '7 days'),
    'returning_week', (select count(distinct user_id) from public.visits where created_at > now() - interval '7 days' and not first),
    'visits_week', (select count(*) from public.visits where created_at > now() - interval '7 days'),
    'wallets', (select coalesce(sum(wallet), 0) from public.profiles),
    'income', (select coalesce(sum(amount), 0) from public.ad_bids where status in ('paid', 'live', 'ended')),
    'income_week', (select coalesce(sum(amount), 0) from public.ad_bids where status in ('paid', 'live', 'ended') and created_at > now() - interval '7 days'),
    'bids_waiting', (select count(*) from public.ad_bids where status = 'pending'),
    'bids_live', (select count(*) from public.ad_bids where status = 'live'),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', to_char(d.day, 'YYYY-MM-DD'),
        'joined', (select count(*) from public.profiles p where p.created_at >= d.day and p.created_at < d.day + interval '1 day'),
        'active', (select count(*) from public.profiles p where p.seen_at >= d.day and p.seen_at < d.day + interval '1 day')) order by d.day), '[]')
      from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d(day)));
end $$;
