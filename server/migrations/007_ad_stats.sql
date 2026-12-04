-- What an advertiser can see: how many different people looked at the ad in the bar, opened it, and followed its link.
alter table public.ad_bids add column views int not null default 0, add column opens int not null default 0;

-- One row per person, per ad, per kind, per day, so refreshing or staring all day counts once.
create table public.ad_viewers (
  bid uuid not null references public.ad_bids (id) on delete cascade,
  user_id uuid not null,
  kind text not null check (kind in ('look', 'open')),
  day date not null default current_date,
  primary key (bid, user_id, kind, day)
);

create function public.ad_look(ad int, kind text) returns void language plpgsql as $$
declare shown uuid;
begin
  if public.me() is null or ad_look.kind not in ('look', 'open') then return; end if;
  select id into shown from public.ad_bids b where b.slot = ad_look.ad and b.status = 'live';
  if shown is null then return; end if;
  insert into public.ad_viewers (bid, user_id, kind) values (shown, public.me(), ad_look.kind) on conflict do nothing;
  if found then
    update public.ad_bids b set views = b.views + (ad_look.kind = 'look')::int, opens = b.opens + (ad_look.kind = 'open')::int where b.id = shown;
  end if;
end $$;

create or replace function public.my_bids() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'slot', slot, 'title', title, 'amount', amount, 'status', status, 'note', note, 'created_at', created_at, 'ends_at', ends_at,
    'views', views, 'opens', opens, 'clicks', clicks) order by created_at desc), '[]')
  from public.ad_bids where user_id = public.me();
$$;
