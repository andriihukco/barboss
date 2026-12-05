-- The Christmas switch: one row, read by everybody (GET /api/theme), changed only by an admin.
create table public.site_settings (
  one boolean primary key default true check (one),
  christmas boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.site_settings default values;
alter table public.site_settings enable row level security;

create function public.admin_theme_set(christmas boolean) returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  if christmas is null then raise exception 'bad_theme'; end if;
  update public.site_settings set christmas = admin_theme_set.christmas, updated_at = now() where one;
  return (select jsonb_build_object('christmas', s.christmas) from public.site_settings s where s.one);
end $$;

-- The staff door code and the admin password the admin chose in the panel. Only salted hashes are stored (made by the server, never here).
-- No row means the values from the environment (ADMIN_PASSWORD, ADMIN_PIN) still apply; a stored value replaces them.
create table public.admin_codes (
  one boolean primary key default true check (one),
  password_hash text,
  pin_hash text,
  updated_at timestamptz not null default now()
);
alter table public.admin_codes enable row level security;
