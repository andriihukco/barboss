-- One advertiser may hold up to 5 places at once, and every ad can rotate through up to 5 pictures ("frames") on its wall.
-- The ad's own title, text and picture are frame 1; frames 2 to 5 live here.
alter table public.ad_bids add column details text not null default '' check (length(details) <= 400);

create table public.ad_frames (
  bid uuid not null references public.ad_bids (id) on delete cascade,
  pos int not null check (pos between 2 and 5),
  title text not null check (length(title) between 2 and 60),
  subtitle text not null default '' check (length(subtitle) <= 90),
  image uuid references public.ad_images (id),
  primary key (bid, pos)
);

-- The house rules in one place. Anything on this list is refused, whatever the bid.
create function public.ad_text_ok(t text) returns boolean language sql immutable as $$
  select coalesce(t, '') !~* '(казино|букмекер|ставки на спорт|порно|еротик|інтим|наркот|зброя|зброї|кредит без|швидкі гроші|піраміда|крипто|18\+)'
$$;

-- A bundle: the more places somebody already holds, the cheaper the next one. Counts every place still in play.
create function public.bundle_discount(n int) returns numeric language sql immutable as $$
  select (array[1.0, 0.9, 0.85, 0.8, 0.75])[least(greatest(n, 0), 4) + 1]
$$;
create function public.my_active_bids() returns int language sql stable as $$
  select count(*)::int from public.ad_bids where user_id = public.me() and status in ('pending', 'approved', 'paid', 'live')
$$;
/* The lowest bid for the next place of this advertiser: the usual minimum less the bundle discount. The discount never lets a bid under an accepted one: beating it by a tenth still applies in full. */
create function public.my_next_bid(s int) returns int language sql stable as $$
  select greatest(ceil(a.min_bid * public.bundle_discount(public.my_active_bids()))::int, coalesce((select ceil(max(amount) * 1.1)::int from public.ad_bids where slot = s and status in ('approved', 'paid')), 0))
  from public.ad_slots a where a.slot = s
$$;

drop function public.place_bid(int, text, text, text, uuid, text, int);
create function public.place_bid(slot int, title text, subtitle text, link_url text, image uuid, contact text, amount int, details text default '', frames jsonb default '[]') returns jsonb language plpgsql as $$
declare least_bid int; made uuid; f jsonb; i int := 2;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  if exists (select 1 from public.profiles p where p.user_id = public.me() and p.blocked) then raise exception 'blocked'; end if;
  perform pg_advisory_xact_lock(4244);
  if public.my_active_bids() >= 5 then raise exception 'too_many_slots'; end if;
  if (select count(*) from public.ad_bids b where b.user_id = public.me() and b.status = 'pending') >= 5 then raise exception 'too_many_bids'; end if;
  if not (public.ad_text_ok(place_bid.title) and public.ad_text_ok(place_bid.subtitle) and public.ad_text_ok(place_bid.details)) then raise exception 'banned_text'; end if;
  if jsonb_typeof(coalesce(place_bid.frames, '[]')) <> 'array' or jsonb_array_length(coalesce(place_bid.frames, '[]')) > 4 then raise exception 'too_many_frames'; end if;
  least_bid := public.my_next_bid(place_bid.slot);
  if least_bid is null then raise exception 'no_slot'; end if;
  if place_bid.amount is null or place_bid.amount < least_bid then raise exception 'low_bid'; end if;
  if place_bid.image is not null and not exists (select 1 from public.ad_images i where i.id = place_bid.image and i.user_id = public.me()) then raise exception 'bad_image'; end if;
  insert into public.ad_bids (user_id, slot, title, subtitle, link_url, image, contact, amount, details)
  values (public.me(), place_bid.slot, trim(place_bid.title), trim(coalesce(place_bid.subtitle, '')), nullif(trim(place_bid.link_url), ''), place_bid.image, trim(place_bid.contact), place_bid.amount, left(trim(coalesce(place_bid.details, '')), 400))
  returning id into made;
  for f in select * from jsonb_array_elements(coalesce(place_bid.frames, '[]')) loop
    if not public.ad_text_ok(f ->> 'title') or not public.ad_text_ok(f ->> 'subtitle') then raise exception 'banned_text'; end if;
    if nullif(f ->> 'image', '') is not null and not exists (select 1 from public.ad_images im where im.id = (f ->> 'image')::uuid and im.user_id = public.me()) then raise exception 'bad_image'; end if;
    insert into public.ad_frames (bid, pos, title, subtitle, image) values (made, i, trim(f ->> 'title'), trim(coalesce(f ->> 'subtitle', '')), nullif(f ->> 'image', '')::uuid);
    i := i + 1;
  end loop;
  return public.my_bids();
end $$;

create or replace function public.current_ads() returns jsonb language plpgsql as $$
begin
  perform public.settle_ads();
  return (select jsonb_agg(jsonb_build_object('slot', s.slot, 'title', coalesce(b.title, s.title), 'subtitle', case when b.id is null then s.subtitle else b.subtitle end, 'color', s.color,
    'image', b.image, 'link_url', b.link_url, 'ends_at', b.ends_at, 'next_bid', public.my_next_bid(s.slot), 'details', coalesce(b.details, ''),
    'frames', coalesce((select jsonb_agg(jsonb_build_object('title', f.title, 'subtitle', f.subtitle, 'image', f.image) order by f.pos) from public.ad_frames f where f.bid = b.id), '[]')) order by s.slot)
  from public.ad_slots s left join public.ad_bids b on b.slot = s.slot and b.status = 'live');
end $$;

-- The admin must see every picture before an ad goes live, not only the first.
create or replace function public.admin_bids() returns jsonb language plpgsql as $$
begin
  perform public.must_be_admin(); perform public.settle_ads();
  return (select coalesce(jsonb_agg(to_jsonb(b) || jsonb_build_object('frames', coalesce((select jsonb_agg(jsonb_build_object('title', f.title, 'subtitle', f.subtitle, 'image', f.image) order by f.pos) from public.ad_frames f where f.bid = b.id), '[]'))), '[]')
    from (select * from public.ad_bids order by (status = 'pending') desc, created_at desc limit 200) b);
end $$;
