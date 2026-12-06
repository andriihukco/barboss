-- New players start with 1000 ₴. Players who already exist keep what they have.
alter table public.profiles alter column wallet set default 1000;

-- A Telegram account proved through the Login Widget. Written only by the server, after it has checked the widget's signature.
alter table public.profiles add column tg_id bigint unique, add column tg_username text;
