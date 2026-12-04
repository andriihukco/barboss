-- Invite links: every player has a short code (barboss.bar/i/<code>); a friend who opens it is remembered as invited by that player.
alter table public.profiles add column invite_code text unique, add column invited_by uuid references public.users (id) on delete set null;

create function public.my_invite() returns jsonb language plpgsql as $$
declare c text; tries int := 0;
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  insert into public.profiles (user_id) values (public.me()) on conflict do nothing;
  select invite_code into c from public.profiles where user_id = public.me();
  while c is null and tries < 8 loop
    tries := tries + 1;
    begin
      update public.profiles set invite_code = substr(md5(random()::text || clock_timestamp()::text), 1, 8) where user_id = public.me() and invite_code is null returning invite_code into c;
      exit when c is not null;
    exception when unique_violation then c := null;
    end;
    select invite_code into c from public.profiles where user_id = public.me();
  end loop;
  return jsonb_build_object('code', c, 'joined', (select count(*) from public.profiles where invited_by = public.me()));
end $$;

/* The first invite a person opens counts; nobody invites themselves. */
create function public.claim_invite(code text) returns void language plpgsql as $$
begin
  if public.me() is null then raise exception 'no_auth'; end if;
  insert into public.profiles (user_id) values (public.me()) on conflict do nothing;
  update public.profiles p set invited_by = i.user_id
  from public.profiles i
  where p.user_id = public.me() and p.invited_by is null and i.invite_code = lower(trim(claim_invite.code)) and i.user_id <> public.me();
end $$;
