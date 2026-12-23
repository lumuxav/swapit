begin;
alter table public.profiles add column share_phone boolean not null default false;
alter table public.swaps
  add column meet_code text check (meet_code ~ '^[0-9]{6}$'),
  add column top_up_ugx integer not null default 0 check (top_up_ugx between 0 and 2000000000),
  add column top_up_payer uuid,
  add constraint valid_payer check ((top_up_ugx=0 and top_up_payer is null) or
    (top_up_ugx>0 and top_up_payer is not null and top_up_payer in (sender,recipient)));
create function public.sw_new_code() returns text language sql volatile set search_path='' as $$
 select lpad(((('x'||left(gen_random_uuid()::text,7))::bit(28)::integer % 1000000))::text,6,'0');
$$;
revoke all on function public.sw_new_code() from public,anonymous,authenticated;
update public.swaps set meet_code=public.sw_new_code() where status='accepted';
-- Restrict the old transition to internal calls. Only the code-aware RPC can confirm.
revoke all on function public.sw_act(uuid,text) from public,anonymous,authenticated;
create function public.sw_decide(p_swap uuid,p_action text,p_code text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_action='confirm' and not exists(select 1 from public.swaps where id=p_swap
    and status='accepted' and auth.uid() in (sender,recipient) and meet_code=p_code)
 then raise exception 'Check the six-digit swap code and try again.'; end if;
 perform public.sw_act(p_swap,p_action);
 if p_action='accept' then update public.swaps set meet_code=public.sw_new_code() where id=p_swap; end if;
end $$;
create function public.sw_propose(p_offer uuid,p_want uuid,p_place text,p_note text,p_amount integer,p_payer text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if p_amount is null or p_amount not between 0 and 2000000000 or
 (p_amount>0 and coalesce(p_payer,'') not in ('me','partner')) then raise exception 'Check the top-up and who pays it.'; end if;
 result:=public.sw_offer(p_offer,p_want,p_place,p_note);
 update public.swaps set top_up_ugx=p_amount,top_up_payer=case when p_amount=0 then null
  when p_payer='me' then sender else recipient end where id=result;
 return result;
end $$;
-- Opt in separately. Saving a different number resets consent.
create function public.sw_share(p_enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.profiles set share_phone=p_enabled where id=auth.uid() and (not p_enabled or phone is not null);
 if not found then raise exception 'Save a private phone number first.'; end if;
end $$;
create function public.get_counterpart_contact(p_swap uuid)
returns text language sql stable security definer set search_path='' as $$
 select p.phone from public.swaps s join public.profiles p
 on p.id=case when s.sender=auth.uid() then s.recipient else s.sender end
 where s.id=p_swap and auth.uid() in (s.sender,s.recipient)
 and s.status in ('accepted','completed') and p.share_phone and p.status='active';
$$;
create or replace function public.sw_publish_profile(p_name text,p_area text,p_phone text,p_agreed boolean)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or p_agreed is not true or length(trim(p_name)) not between 2 and 50
   or length(trim(p_area)) not between 2 and 60 or p_name is null or p_area is null
   or (coalesce(p_phone,'')<>'' and p_phone !~ '^[+]256[0-9]{9}$')
 then raise exception 'Check your name, location and phone.'; end if;
 insert into public.profiles(id,display_name,area,phone,accepted_at)
 values(me,trim(p_name),trim(p_area),nullif(p_phone,''),now())
 on conflict(id) do update set display_name=excluded.display_name, area=excluded.area,
 share_phone=public.profiles.share_phone and public.profiles.phone is not distinct from excluded.phone,phone=excluded.phone,accepted_at=coalesce(public.profiles.accepted_at,now());
end $$;
create or replace function public.sw_dashboard()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Log in first.'; end if;
 return jsonb_build_object(
 'profile',(select to_jsonb(p) from public.profiles p where id=me),
 'items',coalesce((select jsonb_agg(to_jsonb(i)-'owner_id' order by created_at desc)
   from public.items i where owner_id=me and status in ('open','reserved')), '[]'::jsonb),
 'swaps',coalesce((select jsonb_agg(jsonb_build_object(
   'id',s.id,'outgoing',s.sender=me,'status',s.status,'place',s.place,'note',s.note,
   'offered',a.title,'wanted',b.title,'changed_at',s.changed_at,
   'code',case when s.status='accepted' then s.meet_code end,
   'amount',s.top_up_ugx,'iPay',me=s.top_up_payer,'contact',public.get_counterpart_contact(s.id),
   'name',coalesce(p.display_name,'SwapIt member'),
   'member_id',case when p.accepted_at is not null and p.status='active' then p.public_id end,
   'confirmed',case when me=s.sender then s.sender_confirmed else s.recipient_confirmed end,
   'partnerConfirmed',case when me=s.sender then s.recipient_confirmed else s.sender_confirmed end,
   'stars',(select stars from public.swap_ratings r where r.swap_id=s.id and reviewer=me),
   'messages',(select coalesce(jsonb_agg(to_jsonb(m) order by m.id),'[]'::jsonb) from
     (select id,body,author=me as mine,sent_at from public.swap_messages where swap_id=s.id order by id desc limit 50) m)
 ) order by s.changed_at desc)
 from public.swaps s join public.items a on a.id=s.offered join public.items b on b.id=s.wanted
 left join public.profiles p on p.id=case when me=s.sender then s.recipient else s.sender end
 where me in (s.sender,s.recipient)), '[]'::jsonb));
end $$;
revoke all on function public.sw_decide(uuid,text,text) from public,anonymous,authenticated;
grant execute on function public.sw_decide(uuid,text,text) to authenticated;
revoke all on function public.sw_propose(uuid,uuid,text,text,integer,text) from public,anonymous,authenticated;
grant execute on function public.sw_propose(uuid,uuid,text,text,integer,text) to authenticated;
revoke all on function public.sw_share(boolean) from public,anonymous,authenticated;
grant execute on function public.sw_share(boolean) to authenticated;
revoke all on function public.get_counterpart_contact(uuid) from public,anonymous,authenticated;
grant execute on function public.get_counterpart_contact(uuid) to authenticated;
commit;
