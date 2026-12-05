-- The admin's edits of the hall plan: furniture moved, added, removed or swapped, and the material of each door.
-- Stored as edits on top of the built-in layout (src/game/layout.ts), so an empty plan is the original hall.
create table public.plan_settings (
  one boolean primary key default true check (one),
  config jsonb not null default '{"version":1,"removed":[],"moved":{},"swapped":{},"added":[],"doors":{}}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.plan_settings default values;
alter table public.plan_settings enable row level security;

create function public.admin_plan_get() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  return (select config from public.plan_settings where one);
end $$;

create function public.admin_plan_set(config jsonb) returns jsonb language plpgsql as $$
declare saved jsonb;
begin
  perform public.must_be_admin();
  if jsonb_typeof(admin_plan_set.config) <> 'object' then raise exception 'bad_plan'; end if;
  update public.plan_settings set config = admin_plan_set.config, updated_at = now()
   where one returning plan_settings.config into saved;
  return saved;
end $$;
