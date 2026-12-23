begin;
-- A report is private. Separate reporters count once across all types of reports.
create table public.safety_reports (
 id uuid primary key default gen_random_uuid(),reporter uuid not null references neon_auth."user" on delete cascade,
 reported uuid not null references neon_auth."user" on delete cascade check (reported<>reporter),
 kind text not null check(kind in ('item','member','swap','chain')), subject uuid not null,
 reason text not null check(length(btrim(reason)) between 3 and 300),
 reported_at timestamptz not null default now(), resolved_at timestamptz,
 unique(reporter,reported,kind,subject)
);
create index outstanding_reports on public.safety_reports(reported,reporter) where resolved_at is null;
alter table public.safety_reports enable row level security;
revoke all on public.safety_reports from public,anonymous,authenticated;
alter table public.profiles add column deletion_requested_at timestamptz;
alter table public.swaps add column disputed_at timestamptz;
alter table public.swap_chains add column disputed_at timestamptz;

create function public.sw_freeze_items() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='frozen' then
  update public.items set status='hidden',updated_at=now() where owner_id=new.id and status='open';
  update public.swaps set status='cancelled',changed_at=now() where status='pending' and new.id in (sender,recipient);
 elsif old.status='frozen' then
  update public.items set status='open',updated_at=now() where owner_id=new.id and status='hidden';
 end if;
 return new;
end $$;
create trigger freeze_items after update of status on public.profiles for each row
 when (old.status is distinct from new.status) execute function public.sw_freeze_items();
create function public.sw_recheck_reports() returns trigger language plpgsql set search_path='' as $$
begin
 perform 1 from public.profiles where id=new.reported for update;
 if (select count(distinct reporter) from public.safety_reports where reported=new.reported and resolved_at is null)>=3 then
  update public.profiles set status='frozen' where id=new.reported;
 end if;
 return new;
end $$;
create trigger recheck_reports after insert or update on public.safety_reports for each row execute function public.sw_recheck_reports();

create function public.sw_flag(p_kind text,p_subject uuid,p_reason text,p_member uuid)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid;
begin
 if me is null or not exists(select from public.profiles where id=me and status='active' and accepted_at is not null)
 then raise exception 'Complete an active profile before reporting.'; end if;
 if p_kind='item' then select owner_id into target from public.items where id=p_subject and status='open';
 elsif p_kind='member' then select id into target from public.profiles where public_id=p_subject and accepted_at is not null;
 elsif p_kind='swap' then
  select case when sender=me then recipient else sender end into target from public.swaps where id=p_subject and me in (sender,recipient);
 elsif p_kind='chain' then
  select p.id into target from public.profiles p join public.swap_chains c on p.id=any(c.members)
   where c.id=p_subject and me=any(c.members) and p.public_id=p_member;
 end if;
 if target is null or target=me then raise exception 'This report is unavailable.'; end if;
 insert into public.safety_reports(reporter,reported,kind,subject,reason)
 values(me,target,p_kind,p_subject,btrim(p_reason)) on conflict(reporter,reported,kind,subject)
 do update set reason=excluded.reason,reported_at=now();
 if p_kind='swap' then
  update public.swaps set disputed_at=now(),changed_at=now() where id=p_subject and status='accepted';
 elsif p_kind='chain' then
  update public.swap_chains set disputed_at=now(),changed_at=now() where id=p_subject and status='accepted';
 end if;
end $$;
create or replace function public.sw_report(p_item uuid,p_reason text)
returns void language sql security definer set search_path='' as $$
 select public.sw_flag('item',p_item,p_reason,null);
$$;
create function public.sw_my_reports() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'reason',reason,'resolved',resolved_at is not null)
 order by reported_at desc),'[]'::jsonb) from public.safety_reports where reporter=auth.uid();
$$;

-- Enforce limits on the server for all callers including earlier app versions.
create function public.sw_check_trade() returns trigger language plpgsql set search_path='' as $$
declare ids uuid[]; people uuid[]; cap integer:=300000; extra integer:=0;
begin
 if tg_op='UPDATE' and old.disputed_at is not null and
   (new.status='completed' or new.status='accepted') and
   (to_jsonb(old)-'disputed_at') is distinct from (to_jsonb(new)-'disputed_at')
 then raise exception 'This swap is under review.'; end if;
 if new.status not in ('pending','accepted') then return new; end if;
 if tg_op='UPDATE' and old.status='accepted' then return new; end if;
 if tg_table_name='swaps' then
  ids:=array[new.offered,new.wanted]; people:=array[new.sender,new.recipient]; extra:=new.top_up_ugx;
 else ids:=new.items;people:=new.members; end if;
 perform 1 from public.profiles where id=any(people) order by id for share;
 if (select count(*) from public.profiles where id=any(people) and accepted_at is not null and status='active')<>cardinality(people)
 then raise exception 'All participants must have active profiles.'; end if;
 if exists(select from public.profiles where id=any(people) and completed_swaps<3)
 and (extra>cap or exists(select from public.items where id=any(ids) and (est_value_ugx is null or est_value_ugx>cap)))
 then raise exception 'For the first 3 swaps, all items must be valued at UGX 300,000 or less.'; end if;
 return new;
end $$;
create trigger guard_swap before insert or update on public.swaps for each row execute function public.sw_check_trade();
create trigger guard_chain before insert or update on public.swap_chains for each row execute function public.sw_check_trade();
create function public.sw_check_listing() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='open' and exists(select from public.profiles where id=new.owner_id and status='frozen' for share) then
  if tg_op='UPDATE' and old.status='reserved' then new.status:='hidden';
  else raise exception 'Posting is paused while your account is reviewed.'; end if;
 end if;
 return new;
end $$;
create trigger guard_listing before insert or update on public.items for each row execute function public.sw_check_listing();

create index message_frequency on public.swap_messages(author,sent_at desc);
create function public.sw_chat_safety() returns trigger language plpgsql set search_path='' as $$
begin
 perform 1 from public.profiles where id=new.author and status='active' for update;
 if not found then raise exception 'Messaging is paused for this account.'; end if;
 if new.body ~* '(wa[.]me|telegram|t[.]me|whats[ ]?app|https?://|([0-9][[:space:]().+-]*){7})'
 then raise exception 'Avoid sharing numbers or links in chat. Use the contact option only if you both feel safe.'; end if;
 if (select count(*) from public.swap_messages where author=new.author and sent_at>now()-interval '1 minute')>=15
 or (select count(distinct swap_id) from public.swap_messages where author=new.author and sent_at>now()-interval '5 minutes' and swap_id<>new.swap_id)>=5
 then raise exception 'Too many messages. Wait a few minutes before trying again.'; end if;
 return new;
end $$;
create trigger check_chat before insert on public.swap_messages for each row execute function public.sw_chat_safety();

-- Account removal is reviewed by the operator. Do not cascade away a partner's open dispute.
create function public.sw_deletion_request() returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first.'; end if;
 if exists(select from public.swaps where me in(sender,recipient) and status='accepted')
 or exists(select from public.swap_chains where me=any(members) and status='accepted')
 then raise exception 'Finish or resolve active handovers before requesting deletion.'; end if;
 insert into public.profiles(id,status,deletion_requested_at) values(me,'frozen',now())
 on conflict(id) do update set status='frozen',deletion_requested_at=now(),share_phone=false,phone=null;
end $$;
revoke all on function public.sw_freeze_items() from public,anonymous,authenticated;
revoke all on function public.sw_recheck_reports() from public,anonymous,authenticated;
revoke all on function public.sw_check_trade() from public,anonymous,authenticated;
revoke all on function public.sw_check_listing() from public,anonymous,authenticated;
revoke all on function public.sw_chat_safety() from public,anonymous,authenticated;
revoke all on function public.sw_deletion_request() from public,anonymous,authenticated;
grant execute on function public.sw_deletion_request() to authenticated;
revoke all on function public.sw_my_reports() from public,anonymous,authenticated;
grant execute on function public.sw_my_reports() to authenticated;
revoke all on function public.sw_flag(text,uuid,text,uuid) from public,anonymous,authenticated;
grant execute on function public.sw_flag(text,uuid,text,uuid) to authenticated;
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
   'disputed',s.disputed_at is not null,'code',case when s.status='accepted' then s.meet_code end,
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
create or replace function public.sw_chains() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',c.id,'status',c.status,'place',c.place,'approved',auth.uid()=any(c.approved),
  'approvals',cardinality(c.approved),'confirmed',auth.uid()=any(c.confirmed),
  'confirmations',cardinality(c.confirmed),'disputed',c.disputed_at is not null,'code',case when c.status='accepted' then c.meet_code end,
  'legs',(select jsonb_agg(jsonb_build_object('name',p.display_name,'member_id',p.public_id,'mine',p.id=auth.uid(),
    'give',a.title,'receive',b.title,'value',a.est_value_ugx) order by k)
    from generate_series(1,3) k join public.profiles p on p.id=c.members[k]
    join public.items a on a.id=c.items[k] join public.items b on b.id=c.items[1+k%3])
 ) order by c.changed_at desc),'[]'::jsonb) from public.swap_chains c where auth.uid()=any(c.members);
$$;
commit;
