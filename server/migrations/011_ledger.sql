-- A bank statement for the play-money wallet. Every change of the balance is written down by a trigger, so no code path can forget.
create table public.transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null,
  note text not null default '',
  amount int not null,
  balance int not null,
  created_at timestamptz not null default now()
);
create index transactions_user on public.transactions (user_id, id desc);
alter table public.transactions enable row level security;

create function public.ledger() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into public.transactions (user_id, kind, amount, balance) values (new.user_id, 'opening', new.wallet, new.wallet);
  elsif new.wallet <> old.wallet then
    insert into public.transactions (user_id, kind, note, amount, balance)
    values (new.user_id, coalesce(nullif(current_setting('app.fn', true), ''), 'other'), coalesce(current_setting('app.note', true), ''), new.wallet - old.wallet, new.wallet);
  end if;
  return null;
end $$;
create trigger profiles_ledger after insert or update of wallet on public.profiles for each row execute function public.ledger();

-- Everybody who exists already starts their statement with today's balance.
insert into public.transactions (user_id, kind, amount, balance) select user_id, 'opening', wallet, wallet from public.profiles;

create function public.my_transactions() returns jsonb language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  return jsonb_build_object(
    'items', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.id desc), '[]') from (select * from public.transactions where user_id = public.me() order by id desc limit 200) t),
    'income', (select coalesce(sum(amount), 0) from public.transactions where user_id = public.me() and amount > 0 and kind <> 'opening'),
    'spent', (select coalesce(-sum(amount), 0) from public.transactions where user_id = public.me() and amount < 0),
    'wins', (select count(*) from public.transactions where user_id = public.me() and kind = 'play_dice' and amount > 0),
    'losses', (select count(*) from public.transactions where user_id = public.me() and kind = 'play_dice' and amount < 0));
end $$;

-- Wiping a player (admin) must clear the statement of those who keep their user row.
create or replace function public.admin_remove_users(target uuid) returns int language plpgsql as $$
declare ids uuid[]; n int;
begin
  perform public.must_be_admin();
  select coalesce(array_agg(u.id), '{}') into ids from public.users u left join public.profiles p on p.user_id = u.id
   where (admin_remove_users.target is null and not coalesce(p.is_admin, false)) or u.id = admin_remove_users.target;
  n := coalesce(array_length(ids, 1), 0);
  delete from public.sessions where user_id = any (ids);
  delete from public.visits where user_id = any (ids);
  delete from public.transactions where user_id = any (ids);
  delete from public.aura_gifts g where g.giver = any (ids) or g.target = any (ids);
  delete from public.ad_viewers where user_id = any (ids);
  delete from public.profiles where user_id = any (ids);
  delete from public.users u where u.id = any (ids) and not exists (select 1 from public.ad_bids b where b.user_id = u.id);
  return n;
end $$;
