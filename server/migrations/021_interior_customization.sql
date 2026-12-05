create table public.interior_settings (
  one boolean primary key default true check (one),
  config jsonb not null default '{
    "version": 1,
    "floors": {
      "upper": {
        "wall": "#527b74",
        "trim": "#c79a4e",
        "ceiling": "#d8cbb1",
        "wallpaper": "plain",
        "floorTexture": "flagstone"
      },
      "basement": {
        "wall": "#4d5964",
        "trim": "#b08c54",
        "ceiling": "#333a43",
        "wallpaper": "plain",
        "floorTexture": "flagstone"
      }
    },
    "furniture": {}
  }'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.interior_settings default values;
alter table public.interior_settings enable row level security;

create function public.admin_interior_get() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin();
  return (select config from public.interior_settings where one);
end $$;

create function public.admin_interior_set(config jsonb) returns jsonb language plpgsql as $$
declare saved jsonb;
begin
  perform public.must_be_admin();
  if jsonb_typeof(admin_interior_set.config) <> 'object' then raise exception 'bad_interior_settings'; end if;
  update public.interior_settings set config = admin_interior_set.config, updated_at = now()
   where one returning interior_settings.config into saved;
  return saved;
end $$;
