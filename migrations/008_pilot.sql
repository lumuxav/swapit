-- Pilot rollout. Existing listings, approvals and limits are preserved.
begin;
create table public.market_settings (
 singleton boolean primary key default true check(singleton),
 starter_cap integer not null default 300000 check(starter_cap between 1000 and 2000000000),
 allow_verified boolean not null default false,
 screen_listings boolean not null default false
);
insert into public.market_settings default values;
create table public.pilot_feedback(
 id uuid primary key default gen_random_uuid(),
 member uuid not null references public.profiles on delete cascade,
 body text not null check(char_length(btrim(body)) between 3 and 500),
 created_at timestamptz not null default now()
);
create table public.market_audit(
 id bigint generated always as identity primary key,
 actor uuid not null, action text not null, subject uuid,
 reason text not null, created_at timestamptz not null default now()
);
create table public.push_devices(
 endpoint text primary key, member uuid not null references public.profiles on delete cascade,
 p256dh text not null, auth_key text not null, created_at timestamptz not null default now()
);
create index push_by_member on public.push_devices(member);
alter table public.alerts add column push_claimed_at timestamptz;
alter table public.market_settings enable row level security;
alter table public.pilot_feedback enable row level security;
alter table public.market_audit enable row level security;
alter table public.push_devices enable row level security;
revoke all on public.market_settings,public.pilot_feedback,public.market_audit,public.push_devices from public,anonymous,authenticated;
alter table public.profiles add column avatar text, add column staff_hold boolean not null default false;
alter table public.swaps add column sender_typing_until timestamptz, add column recipient_typing_until timestamptz,
 add column counter_of uuid references public.swaps(id) on delete set null;
alter table public.items add column screened_at timestamptz;
alter table public.verification_requests add column review_id uuid not null default gen_random_uuid() unique;

create function public.sw_avatar(p_photo text) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_photo is not null and (octet_length(p_photo)>36000 or p_photo !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$')
 then raise exception 'Choose a smaller profile photo.'; end if;
 update public.profiles set avatar=p_photo where id=auth.uid() and status='active' and accepted_at is not null;
 if not found then raise exception 'Complete an active profile first.'; end if;
end $$;
create function public.sw_feedback(p_text text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.profiles where id=auth.uid() and status='active' and accepted_at is not null for update;
 if not found then raise exception 'Complete an active profile first.'; end if;
 if p_text is null or length(btrim(p_text)) not between 3 and 500 or exists(select from public.pilot_feedback
 where member=auth.uid() and created_at>now()-interval '1 minute') then raise exception 'Check your feedback or wait a minute.';end if;
 insert into public.pilot_feedback(member,body) values(auth.uid(),btrim(p_text));
end $$;

-- A counteroffer is a fresh proposal for the reversed pair. A stale Accept cannot accept different terms.
create function public.sw_counter(p_swap uuid,p_place text,p_note text,p_amount integer,p_payer text)
returns uuid language plpgsql security definer set search_path='' as $$
declare prior public.swaps%rowtype; result uuid;
begin
 select * into prior from public.swaps where id=p_swap and recipient=auth.uid() and status='pending';
 if not found then raise exception 'That action is no longer available.'; end if;
 perform 1 from public.items where id in(prior.offered,prior.wanted) order by id for update;
 update public.swaps set status='declined',changed_at=now() where id=p_swap and status='pending' and recipient=auth.uid();
 if not found then raise exception 'That action is no longer available.'; end if;
 result:=public.sw_propose(prior.wanted,prior.offered,p_place,p_note,p_amount,p_payer);
 update public.swaps set counter_of=prior.id where id=result;
 return result;
end $$;

-- Lightweight, participant-only chat refresh. Draft text is never sent.
create function public.sw_live(p_swap uuid,p_typing boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); s public.swaps%rowtype;
begin
 select * into s from public.swaps where id=p_swap and me in(sender,recipient)
 and status='accepted' and disputed_at is null and exists(select from public.profiles where id=me and status='active');
 if not found then return null;end if;
 if p_typing is true then
  if me=s.sender then
   update public.swaps set sender_typing_until=now()+interval '5 seconds' where id=s.id and status='accepted' and disputed_at is null
    and coalesce(sender_typing_until,'-infinity') < now()+interval '4 seconds';
  else
   update public.swaps set recipient_typing_until=now()+interval '5 seconds' where id=s.id and status='accepted' and disputed_at is null
    and coalesce(recipient_typing_until,'-infinity') < now()+interval '4 seconds';
  end if;
 end if;
 return jsonb_build_object('typing',coalesce((case when me=s.sender then s.recipient_typing_until else s.sender_typing_until end)>now(),false),
 'messages',(select coalesce(jsonb_agg(to_jsonb(m) order by m.id),'[]'::jsonb) from
 (select id,body,author=me as mine,sent_at from public.swap_messages where swap_id=s.id order by id desc limit 50)m));
end $$;
create function public.sw_message_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select from public.swaps where id=new.swap_id and disputed_at is not null) then raise exception 'This swap is under review.'; end if;
 update public.swaps set sender_typing_until=case when new.author=sender then null else sender_typing_until end,
 recipient_typing_until=case when new.author=recipient then null else recipient_typing_until end where id=new.swap_id;
 return new;
end $$;
create trigger chat_status before insert on public.swap_messages for each row execute function public.sw_message_guard();

create function public.sw_starter(p public.profiles) returns boolean language sql stable set search_path='' as $$
 select p.completed_swaps<3 and not (s.allow_verified and p.verification_level=3 and p.phone_verified_at is not null)
 from public.market_settings s;
$$;
create function public.sw_screen() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='open' and (tg_op='INSERT' or old.status='open') then
  new.screened_at:=null;
  if tg_op='INSERT' then perform 1 from public.profiles where id=new.owner_id for update; end if;
  if exists(select from public.items x where x.owner_id=new.owner_id and x.id<>new.id and x.status in ('open','review','reserved')
    and lower(btrim(x.title))=lower(btrim(new.title)) and lower(btrim(x.wants))=lower(btrim(new.wants))
    and coalesce(x.description,'')=coalesce(new.description,'') and x.photo is not distinct from new.photo)
  then raise exception 'You already listed this item. Edit it in My swaps.'; end if;
  if (select screen_listings from public.market_settings) or
     concat_ws(' ',new.title,new.wants,new.description) ~* '(https?://|wa[.]me/|t[.]me/|send (a )?deposit|pay (me )?first|advance payment|send (me )?(your )?(pin|otp))'
   then new.status:='review'; end if;
 end if;
 return new;
end $$;
create trigger screen_listing before insert or update of title,wants,description,photo on public.items
 for each row execute function public.sw_screen();
-- Marking an already open listing as reviewed leaves pending chains intact.
create or replace function public.sw_expire_chains() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='open' and new.screened_at is not null and new.screened_at is distinct from old.screened_at then return new; end if;
 update public.swap_chains set status='cancelled',changed_at=now() where status='pending' and items @> array[old.id];
 return new;
end $$;
-- Keep flagged items private until approval and let owners withdraw them.
create or replace function public.sw_close(p_item uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.items set status='closed',updated_at=now() where id=p_item and owner_id=auth.uid() and status in('open','review');
 if not found then raise exception 'This listing is unavailable.';end if;
 update public.swaps set status='cancelled',changed_at=now() where status='pending' and p_item in(offered,wanted);
end $$;
create function public.sw_staff() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.moderators m join public.profiles p on p.id=m.member
 where m.member=auth.uid() and p.status='active' and p.accepted_at is not null);
$$;

create function public.sw_operations(p_query text,p_offset integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q text:=lower(left(trim(coalesce(p_query,'')),80)); off_n integer:=greatest(0,p_offset);
begin
 if not public.sw_staff() then raise exception 'Moderator access required.'; end if;
 return jsonb_build_object(
  'settings',(select to_jsonb(s)-'singleton' from public.market_settings s),
  'stats',jsonb_build_object(
   'accounts',(select count(*) from neon_auth."user"),
   'active',(select count(*) from public.profiles where accepted_at is not null and status='active'),
   'open',(select count(*) from public.items where status='open'),
   'reviews',(select count(*) from public.items where status='review'),
   'completed',(select count(*) from public.swaps where status='completed')+(select count(*) from public.swap_chains where status='completed'),
   'proposals',(select count(*) from public.swaps where status='pending')+(select count(*) from public.swap_chains where status='pending'),
   'recent',(select count(*) from public.items where created_at>now()-interval '7 days'),
   'disputes',(select count(*) from public.swaps where disputed_at is not null)+(select count(*) from public.swap_chains where disputed_at is not null),
   'checks',(select count(*) from public.verification_requests where expires_at>now())),
  'holds',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from (
    select id,disputed_at,'swap' as kind from public.swaps where disputed_at is not null and auth.uid() not in(sender,recipient)
    union all select id,disputed_at,'chain' from public.swap_chains where disputed_at is not null and not auth.uid()=any(members)
    order by disputed_at limit 25 offset off_n)v),
  'members',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from (select p.public_id as id,p.display_name as name,p.area,p.status,p.completed_swaps,
   p.verification_level, p.deletion_requested_at is not null as deleting, p.id=auth.uid() as mine, m.member is not null as staff
   from public.profiles p left join public.moderators m on m.member=p.id
   where p.accepted_at is not null and strpos(lower(concat_ws(' ',p.display_name,p.area,p.public_id)),q)>0
   order by p.status desc,p.created_at desc,p.public_id limit 25 offset off_n)v),
  'listings',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from (select i.id,i.title,i.status,i.area,i.est_value_ugx as price,
    p.display_name as owner,i.owner_id=auth.uid() as mine,i.screened_at is not null as approved,p.status='active' as active
    from public.items i join public.profiles p on p.id=i.owner_id where i.status in('open','review','removed')
     and strpos(lower(concat_ws(' ',i.title,i.area,i.id,p.display_name)),q)>0
    order by (i.status='review') desc,i.updated_at desc,i.id limit 25 offset off_n)v),
  'checks',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from (select r.review_id as id,p.display_name as name,r.level,r.expires_at
    from public.verification_requests r join public.profiles p on r.member=p.id where r.expires_at>now() and p.status='active'
    order by r.created_at limit 25 offset off_n)v),
  'feedback',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from (select f.id,f.body,f.created_at,p.display_name as name from public.pilot_feedback f
    join public.profiles p on p.id=f.member order by f.created_at desc limit 25 offset off_n)v),
  'history',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from (select h.id,h.action,h.reason,h.created_at,p.display_name as name
    from public.market_audit h left join public.profiles p on p.public_id=h.actor order by h.id desc limit 25 offset off_n)v)
 );
end $$;
create function public.sw_inspect(p_item uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.sw_staff() then raise exception 'Moderator access required.'; end if;
 return (select jsonb_build_object('title',i.title,'wants',i.wants,'description',i.description,'photo',i.photo,'photos',g.photos)
 from public.items i left join public.listing_images g on g.item_id=i.id where i.id=p_item and i.status in('review','open','removed'));
end $$;
create function public.sw_manage(p_action text,p_subject uuid,p_reason text,p_cap integer,p_verified boolean,p_screen boolean)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid; target uuid; owner uuid; prev text;
begin
 if not public.sw_staff() then raise exception 'Moderator access required.'; end if;
 select public_id into actor from public.profiles where id=auth.uid();
 if p_reason is null or length(btrim(p_reason)) not between 3 and 200 then raise exception 'Give a reason for this change.';end if;
 if p_action='settings' then
  if p_cap is null or p_cap not between 1000 and 2000000000 or p_verified is null or p_screen is null
   then raise exception 'Check the trading limit.';end if;
  update public.market_settings set starter_cap=p_cap,allow_verified=p_verified,screen_listings=p_screen;
  p_reason:=btrim(p_reason)||' · UGX '||p_cap||' · ID '||p_verified||' · review '||p_screen;
 elsif p_action='release' then
  if exists(select from public.safety_reports where subject=p_subject and resolved_at is null) then raise exception 'Review all reports before releasing the hold.';end if;
  update public.swaps set disputed_at=null where id=p_subject and disputed_at is not null and auth.uid() not in(sender,recipient);
  if not found then
    update public.swap_chains set disputed_at=null where id=p_subject and disputed_at is not null and not auth.uid()=any(members);
    if not found then raise exception 'That action is no longer available.';end if;
  end if;
 elsif p_action in ('suspend','restore') then
  select id into target from public.profiles where public_id=p_subject and id<>auth.uid() and deletion_requested_at is null
    and accepted_at is not null and id not in(select member from public.moderators) for update;
  if not found then raise exception 'Choose another member.'; end if;
  if p_action='restore' and (select count(distinct reporter) from public.safety_reports where reported=target and resolved_at is null)>=3
   then raise exception 'Review unresolved reports before restoring this member.';end if;
  update public.profiles set staff_hold=p_action='suspend',status=case when p_action='suspend' then 'frozen' else 'active' end where id=target;
 elsif p_action in ('approve','remove','relist') then
  select owner_id,status into owner,prev from public.items where id=p_subject and owner_id<>auth.uid() for update;
  if not found or not ((p_action='approve' and prev in('open','review')) or (p_action='remove' and prev in('open','review'))
     or (p_action='relist' and prev='removed')) then raise exception 'That action is no longer available.';end if;
  if p_action='relist' and (select count(*) from public.items where owner_id=owner and status in ('open','reserved','review'))>=20
    then raise exception 'Close an item before adding another.';end if;
  update public.items set status=case when p_action='remove' then 'removed' else 'open' end,screened_at=now(),updated_at=now() where id=p_subject;
  if p_action='remove' then
   update public.swaps set status='cancelled',changed_at=now() where status='pending' and p_subject in(offered,wanted);
  end if;
  insert into public.alerts(recipient,body,destination) values(owner,case when p_action='remove' then 'Listing removed after review' else 'Listing approved' end,'/swaps');
 else raise exception 'Select an action.'; end if;
 insert into public.market_audit(actor,action,subject,reason) values(actor,p_action,p_subject,btrim(p_reason));
end $$;
-- Existing RPCs retain their grants.
create or replace function public.sw_save_item(p_id uuid,p_title text,p_wants text,p_area text,
 p_description text,p_category text,p_condition text,p_value integer,p_photo text)
returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); result uuid;
begin
 if me is null or not exists(select from public.profiles where id=me and accepted_at is not null)
 then raise exception 'Complete your profile first.'; end if;
 if length(trim(coalesce(p_title,''))) not between 2 and 90 or length(trim(coalesce(p_wants,''))) not between 2 and 100
   or length(trim(coalesce(p_area,''))) not between 2 and 60 or length(p_description)>700
   or coalesce(p_category,'') not in ('Phones','Computers','Electronics','Fashion','Home','Sports','Other')
   or coalesce(p_condition,'') not in ('New','Like new','Good','Fair','Needs repair')
   or coalesce(p_value,0) not between 1 and 2000000000
   or (p_photo is not null and (octet_length(p_photo)>120000 or p_photo !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$'))
 then raise exception 'Check the listing fields or choose a smaller photo.'; end if;
 if p_id is null then
   perform 1 from public.profiles where id=me for update;
   if (select count(*) from public.items where owner_id=me and status in ('open','reserved','review'))>=20
    then raise exception 'Close an item before adding another.'; end if;
   insert into public.items(owner_id,title,wants,area,description,category,condition,est_value_ugx,photo)
   values(me,trim(p_title),trim(p_wants),trim(p_area),trim(p_description),p_category,p_condition,p_value,p_photo) returning id into result;
 else
   update public.items set title=trim(p_title),wants=trim(p_wants),area=trim(p_area),
    description=trim(p_description),category=p_category,condition=p_condition,est_value_ugx=p_value,
    photo=p_photo,updated_at=now() where id=p_id and owner_id=me and status='open' returning id into result;
   if result is null then raise exception 'This listing is unavailable.'; end if;
   -- Changing terms invalidates earlier proposals.
   update public.swaps set status='cancelled',changed_at=now() where status='pending' and p_id in (offered,wanted);
 end if;
 return result;
end $$;
create or replace function public.sw_dashboard()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Log in first.'; end if;
 return jsonb_build_object(
 'profile',(select to_jsonb(p) from public.profiles p where id=me),
 'items',coalesce((select jsonb_agg(to_jsonb(i)-'owner_id' order by created_at desc)
   from public.items i where owner_id=me and status in ('open','reserved','review')), '[]'::jsonb),
 'swaps',coalesce((select jsonb_agg(jsonb_build_object(
   'id',s.id,'outgoing',s.sender=me,'counter',s.counter_of is not null,'status',s.status,'place',s.place,'note',s.note,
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
create or replace function public.sw_home() returns jsonb language sql stable security definer set search_path='' as $$
 select public.sw_dashboard()||jsonb_build_object('chains',public.sw_chains(),
 'policy',(select jsonb_build_object('cap',starter_cap,'verified',allow_verified,'starter',coalesce((select public.sw_starter(p) from public.profiles p where p.id=auth.uid()),true)) from public.market_settings),
 'holding',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title)),'[]') from public.items where owner_id=auth.uid() and status='removed'),
 'moderator',exists(select from public.moderators where member=auth.uid()),
 'alerts',coalesce((select jsonb_agg(to_jsonb(n)) from (select id,body,destination,seen,created_at
 from public.alerts where recipient=auth.uid() order by id desc limit 40) n),'[]'::jsonb),
 'pending_id',exists(select from public.verification_requests where member=auth.uid() and expires_at>now()));
$$;
create or replace function public.sw_check_trade() returns trigger language plpgsql set search_path='' as $$
declare ids uuid[]; people uuid[]; cap integer:=(select starter_cap from public.market_settings); extra integer:=0;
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
 if exists(select from public.profiles where id=any(people) and public.sw_starter(profiles))
 and (extra>cap or exists(select from public.items where id=any(ids) and (est_value_ugx is null or est_value_ugx>cap)))
 then
   if cap=300000 then raise exception 'For the first 3 swaps, all items must be valued at UGX 300,000 or less.';end if;
   raise exception 'An item or top-up exceeds the current starter limit.';
 end if;
 return new;
end $$;
create or replace function public.sw_moderate(p_report uuid,p_action text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.safety_reports%rowtype;
begin
 if not exists(select from public.moderators m join public.profiles p on p.id=m.member where member=auth.uid() and p.status='active')
 then raise exception 'Moderator access required.';end if;
 if p_action<>'list' then
  select * into r from public.safety_reports where id=p_report and resolved_at is null for update;
  if not found or r.reported=auth.uid() or r.reporter=auth.uid()
   or (r.kind='chain' and exists(select from public.swap_chains where id=r.subject and auth.uid()=any(members)))
   or (p_action='freeze' and exists(select from public.moderators where member=r.reported)) then raise exception 'Choose another moderator for this report.';end if;
  if p_action not in ('dismiss','freeze') or p_action is null then raise exception 'Select an action.';end if;
  update public.safety_reports set resolved_at=now() where id=r.id;
  insert into public.market_audit(actor,action,subject,reason) select public_id,p_action,p_report,'Report review' from public.profiles where id=auth.uid();
  if p_action='freeze' then update public.profiles set status='frozen',staff_hold=true where id=r.reported;
  elsif not exists(select from public.safety_reports where reported=r.reported and resolved_at is null) then
   update public.profiles set status='active' where id=r.reported and deletion_requested_at is null and not staff_hold;
  end if;
  if p_action='dismiss' and not exists(select from public.safety_reports where subject=r.subject and resolved_at is null) then
   if r.kind='swap' then update public.swaps set disputed_at=null where id=r.subject;
   elsif r.kind='chain' then update public.swap_chains set disputed_at=null where id=r.subject;end if;
  end if;
 end if;
 return coalesce((select jsonb_agg(to_jsonb(q)) from (select t.id,t.kind,t.reason,t.reported_at,p.display_name,p.status,
  case when t.kind='item' then (select title from public.items where id=t.subject) end as item
  from public.safety_reports t join public.profiles p on p.id=t.reported where t.resolved_at is null order by t.reported_at limit 100)q),'[]'::jsonb);
end $$;
create or replace function public.sw_service_member() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'folder',p.public_id,'high',exists(select from public.items where owner_id=p.id and status='open' and est_value_ugx>(select starter_cap from public.market_settings)))
 from public.profiles p where p.id=auth.uid() and p.status='active' and p.accepted_at is not null;
$$;
create or replace function public.sw_member(p_id uuid, p_offset integer)
returns jsonb language sql stable security definer set search_path='' as $$
  select to_jsonb(v) || jsonb_build_object(
    'avatar',p.avatar,'reviews',coalesce((
      select jsonb_agg(to_jsonb(q)) from (
        select r.stars,r.comment from public.swap_ratings r where r.rated=p.id
        order by r.reviewed_at desc nulls last,r.swap_id limit 10
      ) q
    ),'[]'::jsonb),
    'open_count',(select count(*) from public.items where owner_id=p.id and status='open'),
    'items',public.sw_browse('','','',0,null,array(
      select i.id from public.items i where i.owner_id=p.id and i.status='open'
      order by i.created_at desc,i.id limit 6 offset greatest(p_offset,0)
    ),'new')
  )
  from public.public_profiles v join public.profiles p on p.public_id=v.id
  where v.id=p_id;
$$;
create or replace function public.sw_browse(p_term text,p_area text,p_category text,p_offset integer,
  p_id uuid,p_ids uuid[],p_sort text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(listing)), '[]'::jsonb) from (
 select i.id,i.title,i.description,i.category,i.condition,i.est_value_ugx,i.area,i.wants,
   i.created_at,i.photo,i.status,
   case when p.accepted_at is not null and p.status='active' then p.public_id end as member_id,
   p.verification_level,p.completed_swaps,public.sw_starter(p) as starter,case when p_id is not null then p.avatar end as avatar,
   exists(select from public.group_members mine join public.group_members theirs using(group_id)
    where mine.user_id=auth.uid() and theirs.user_id=i.owner_id and mine.user_id<>theirs.user_id
    and mine.status='approved' and theirs.status='approved') as shared_group,coalesce(nullif(p.display_name,''),'SwapIt member') as member,
   coalesce(i.owner_id=auth.uid(),false) as mine,
   (select round(avg(stars),1) from public.swap_ratings r where r.rated=i.owner_id) as rating
 from public.items i left join public.profiles p on p.id=i.owner_id
 where i.status='open' and coalesce(p.status,'active')='active' and (p_id is null or i.id=p_id) and (p_ids is null or i.id=any(p_ids))
   and (p_category='' or p_category=i.category)
   and (p_area='' or strpos(lower(coalesce(i.area,'')),lower(left(trim(p_area),60)))>0)
   and (p_term='' or strpos(lower(concat_ws(' ',i.title,i.wants,i.description,i.category,i.area,i.condition)),
      lower(left(trim(p_term),100)))>0)
 order by case when p_sort='low' then i.est_value_ugx end,
          case when p_sort='high' then i.est_value_ugx end desc nulls last,
          i.created_at desc,i.id limit 13 offset greatest(p_offset,0)
 ) listing;
$$;
create or replace function public.sw_catalog(p_after uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb)
 from (select i.id,i.title,i.wants,i.category,i.area,i.est_value_ugx,
 public.sw_starter(p) as starter,p.public_id as member_id,p.display_name as member,i.owner_id=auth.uid() as mine
 from public.items i join public.profiles p on p.id=i.owner_id
 where auth.uid() is not null and i.status='open' and p.status='active' and p.accepted_at is not null
 and (p_after is null or i.id>p_after) order by i.id limit 250) q;
$$;
revoke all on function public.sw_staff() from public,anonymous,authenticated;
revoke all on function public.sw_screen() from public,anonymous,authenticated;
revoke all on function public.sw_starter(public.profiles) from public,anonymous,authenticated;
revoke all on function public.sw_message_guard() from public,anonymous,authenticated;
revoke all on function public.sw_avatar(text) from public,anonymous,authenticated;
grant execute on function public.sw_avatar(text) to authenticated;
revoke all on function public.sw_feedback(text) from public,anonymous,authenticated;
grant execute on function public.sw_feedback(text) to authenticated;
revoke all on function public.sw_counter(uuid,text,text,integer,text) from public,anonymous,authenticated;
grant execute on function public.sw_counter(uuid,text,text,integer,text) to authenticated;
revoke all on function public.sw_live(uuid,boolean) from public,anonymous,authenticated;
grant execute on function public.sw_live(uuid,boolean) to authenticated;
revoke all on function public.sw_operations(text,integer) from public,anonymous,authenticated;
grant execute on function public.sw_operations(text,integer) to authenticated;
revoke all on function public.sw_inspect(uuid) from public,anonymous,authenticated;
grant execute on function public.sw_inspect(uuid) to authenticated;
revoke all on function public.sw_manage(text,uuid,text,integer,boolean,boolean) from public,anonymous,authenticated;
grant execute on function public.sw_manage(text,uuid,text,integer,boolean,boolean) to authenticated;
-- Sitemaps need public listing IDs only. Leave room for home and privacy.
create function public.sw_sitemap() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x.id),'[]'::jsonb) from
 (select i.id from public.items i join public.profiles p on p.id=i.owner_id
  where i.status='open' and p.status='active' and p.accepted_at is not null
  order by i.updated_at desc,i.id limit 49998) x;
$$;
revoke all on function public.sw_sitemap() from public,anonymous,authenticated;
grant execute on function public.sw_sitemap() to anonymous,authenticated;
notify pgrst, 'reload schema';
commit;
