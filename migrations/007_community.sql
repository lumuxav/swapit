begin;
alter table public.profiles add column phone_verified_at timestamptz;
create table public.groups(
 id uuid primary key default gen_random_uuid(),name text not null check(length(btrim(name)) between 3 and 50),
 description text not null check(length(description)<=200),admin_id uuid not null references public.profiles on delete cascade
);
create unique index unique_group_name on public.groups(lower(name));
create table public.group_members(
 group_id uuid references public.groups on delete cascade,user_id uuid references public.profiles on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','declined')),primary key(group_id,user_id)
);
create index membership_by_user on public.group_members(user_id,status);
create table public.alerts(
 id bigint generated always as identity primary key,recipient uuid not null references public.profiles on delete cascade,
 body text not null, destination text not null, seen boolean not null default false,created_at timestamptz not null default now()
);
create index member_alerts on public.alerts(recipient,id desc);
create table public.listing_images(
 item_id uuid primary key references public.items on delete cascade,photos text[] not null check(cardinality(photos)<=3)
);
-- Only the server role and the operator can access sensitive verification state.
create table public.verification_requests(
 member uuid primary key references public.profiles on delete cascade,level integer not null check(level in (2,3)),
 object_prefix text not null,created_at timestamptz not null default now(),expires_at timestamptz not null
);
create table public.provider_limits(member uuid references public.profiles on delete cascade,
 service text,window_start timestamptz not null default now(),uses integer not null default 1,primary key(member,service));
create table public.moderators(member uuid primary key references public.profiles on delete cascade);
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.alerts enable row level security;
alter table public.listing_images enable row level security;
alter table public.verification_requests enable row level security;
alter table public.provider_limits enable row level security;
alter table public.moderators enable row level security;
revoke all on public.groups,public.group_members,public.alerts,public.listing_images,public.verification_requests,
 public.provider_limits,public.moderators from public,anonymous,authenticated;

create function public.sw_reset_phone() returns trigger language plpgsql set search_path='' as $$
begin
 if new.phone is distinct from old.phone then new.phone_verified_at:=null;new.share_phone:=false; end if;
 return new;
end $$;
create trigger reset_phone_verification before update of phone on public.profiles for each row execute function public.sw_reset_phone();
revoke all on function public.sw_reset_phone() from public,anonymous,authenticated;
create function public.sw_service_member() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'folder',p.public_id,'high',exists(select from public.items where owner_id=p.id and status='open' and est_value_ugx>300000))
 from public.profiles p where p.id=auth.uid() and p.status='active' and p.accepted_at is not null;
$$;
create function public.sw_save_gallery(p_id uuid,p_title text,p_wants text,p_area text,p_description text,
 p_category text,p_condition text,p_value integer,p_photo text,p_extra text[])
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; pic text; folder text;
begin
 select public_id::text into folder from public.profiles where id=auth.uid();
 if cardinality(p_extra)>3 or folder is null then raise exception 'Choose up to four photos.'; end if;
 foreach pic in array coalesce(p_extra,'{}') loop
  if pic is null or octet_length(pic)>120000 or not (pic ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$'
    or pic ~ ('^/api/photo/'||folder||'/[0-9a-f-]{36}$'))
  then raise exception 'Invalid photo. Choose a smaller image.';end if;
 end loop;
 result:=public.sw_save_item(p_id,p_title,p_wants,p_area,p_description,p_category,p_condition,p_value,p_photo);
 insert into public.listing_images values(result,coalesce(p_extra,'{}')) on conflict(item_id) do update set photos=excluded.photos;
 return result;
end $$;
create function public.sw_gallery(p_item uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((select to_jsonb(g.photos) from public.listing_images g join public.items i on i.id=g.item_id
 where i.id=p_item and (i.status='open' or i.owner_id=auth.uid())),'[]'::jsonb);
$$;
revoke all on function public.sw_gallery(uuid) from public,anonymous,authenticated;
grant execute on function public.sw_gallery(uuid) to anonymous,authenticated;

create function public.sw_groups() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',g.id,'name',g.name,'description',g.description,'admin',g.admin_id=auth.uid(),
 'membership',(select status from public.group_members where group_id=g.id and user_id=auth.uid()),
 'size',(select count(*) from public.group_members where group_id=g.id and status='approved'),
 'requests',case when g.admin_id=auth.uid() then coalesce((select jsonb_agg(jsonb_build_object('id',p.public_id,'name',p.display_name))
 from public.group_members m join public.profiles p on p.id=m.user_id where m.group_id=g.id and m.status='pending'),'[]'::jsonb) end)
 order by g.name),'[]'::jsonb) from public.groups g where auth.uid() is not null;
$$;
create function public.sw_group(p_action text,p_group uuid,p_user uuid,p_name text,p_description text)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); g public.groups%rowtype; target uuid;
begin
 perform 1 from public.profiles where id=me and accepted_at is not null and status='active' for update;
 if not found then raise exception 'Complete an active profile first.'; end if;
 if p_action='create' then
  if (select count(*) from public.groups where admin_id=me)>=5 then raise exception 'You already manage five groups.';end if;
  insert into public.groups(name,description,admin_id) values(btrim(p_name),btrim(coalesce(p_description,'')),me) returning * into g;
  insert into public.group_members values(g.id,me,'approved');
  return;
 end if;
 select * into g from public.groups where id=p_group for update;
 if not found then raise exception 'Group unavailable.';end if;
 if p_action='join' then
  insert into public.group_members(group_id,user_id) values(g.id,me);
  insert into public.alerts(recipient,body,destination) values(g.admin_id,'New request to join '||g.name,'/groups');
 elsif p_action in ('approve','decline') and g.admin_id=me then
  select id into target from public.profiles where public_id=p_user;
  update public.group_members set status=case when p_action='approve' then 'approved' else 'declined' end
   where user_id=target and group_id=g.id and status='pending';
  if not found then raise exception 'Request unavailable.';end if;
  insert into public.alerts(recipient,body,destination) values(target,case when p_action='approve' then 'Approved for ' else 'Request declined for ' end||g.name,'/groups');
 elsif p_action='leave' and g.admin_id<>me then
  delete from public.group_members where group_id=g.id and user_id=me and status<>'declined';
 else raise exception 'Group action unavailable.';end if;
exception when unique_violation then raise exception 'This group name or request already exists.';
end $$;
create function public.sw_notify() returns trigger language plpgsql set search_path='' as $$
declare recipients uuid[]; msg text;
begin
 if tg_table_name='swap_messages' then
  select array[sender,recipient] into recipients from public.swaps where id=new.swap_id;
  msg:='New message from your swap partner';
 else
  if tg_table_name='swaps' then recipients:=array[new.sender,new.recipient];
  else recipients:=new.members; end if;
  if tg_op='UPDATE' and new.status=old.status and
    new.disputed_at is not distinct from old.disputed_at and new.changed_at=old.changed_at then return new; end if;
  msg:=case when tg_table_name='swaps' then 'Swap' else '3-way swap' end||
    case when new.disputed_at is not null then ' under review' when tg_op='INSERT' then ' proposal received'
    when new.status=old.status then ' updated' else ' '||new.status end;
 end if;
 insert into public.alerts(recipient,body,destination) select id,msg,'/swaps' from public.profiles
 where id=any(recipients) and id is distinct from auth.uid();
 return new;
end $$;
revoke all on function public.sw_notify() from public,anonymous,authenticated;
create trigger alert_swap after insert or update of status,recipient_confirmed,sender_confirmed,disputed_at on public.swaps
 for each row execute function public.sw_notify();
create trigger alert_chain after insert or update on public.swap_chains for each row execute function public.sw_notify();
create trigger alert_message after insert on public.swap_messages for each row execute function public.sw_notify();
create function public.sw_read_alerts(p_through bigint) returns void language sql security definer set search_path='' as $$
 update public.alerts set seen=true where recipient=auth.uid() and id<=p_through and not seen;
$$;
create function public.sw_home() returns jsonb language sql stable security definer set search_path='' as $$
 select public.sw_dashboard()||jsonb_build_object('chains',public.sw_chains(),
 'moderator',exists(select from public.moderators where member=auth.uid()),
 'alerts',coalesce((select jsonb_agg(to_jsonb(n)) from (select id,body,destination,seen,created_at
 from public.alerts where recipient=auth.uid() order by id desc limit 40) n),'[]'::jsonb),
 'pending_id',exists(select from public.verification_requests where member=auth.uid() and expires_at>now()));
$$;
-- The operator appoints moderators separately. No self-enrolment or public role assignment.
create function public.sw_moderate(p_report uuid,p_action text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.safety_reports%rowtype;
begin
 if not exists(select from public.moderators m join public.profiles p on p.id=m.member where member=auth.uid() and p.status='active')
 then raise exception 'Moderator access required.';end if;
 if p_action<>'list' then
  select * into r from public.safety_reports where id=p_report and resolved_at is null for update;
  if not found or r.reported=auth.uid() or r.reporter=auth.uid() then raise exception 'Choose another moderator for this report.';end if;
  if p_action not in ('dismiss','freeze') or p_action is null then raise exception 'Select an action.';end if;
  update public.safety_reports set resolved_at=now() where id=r.id;
  if p_action='freeze' then update public.profiles set status='frozen' where id=r.reported;
  elsif not exists(select from public.safety_reports where reported=r.reported and resolved_at is null) then
   update public.profiles set status='active' where id=r.reported and deletion_requested_at is null;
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
create or replace function public.sw_browse(p_term text,p_area text,p_category text,p_offset integer,
  p_id uuid,p_ids uuid[],p_sort text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(listing)), '[]'::jsonb) from (
 select i.id,i.title,i.description,i.category,i.condition,i.est_value_ugx,i.area,i.wants,
   i.created_at,i.photo,i.status,
   case when p.accepted_at is not null and p.status='active' then p.public_id end as member_id,
   p.verification_level,p.completed_swaps,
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
revoke all on function public.sw_groups() from public,anonymous,authenticated;
grant execute on function public.sw_groups() to authenticated;
revoke all on function public.sw_group(text,uuid,uuid,text,text) from public,anonymous,authenticated;
grant execute on function public.sw_group(text,uuid,uuid,text,text) to authenticated;
revoke all on function public.sw_home() from public,anonymous,authenticated;
grant execute on function public.sw_home() to authenticated;
revoke all on function public.sw_service_member() from public,anonymous,authenticated;
grant execute on function public.sw_service_member() to authenticated;
revoke all on function public.sw_read_alerts(bigint) from public,anonymous,authenticated;
grant execute on function public.sw_read_alerts(bigint) to authenticated;
revoke all on function public.sw_moderate(uuid,text) from public,anonymous,authenticated;
grant execute on function public.sw_moderate(uuid,text) to authenticated;
revoke all on function public.sw_save_gallery(uuid,text,text,text,text,text,text,integer,text,text[]) from public,anonymous,authenticated;
grant execute on function public.sw_save_gallery(uuid,text,text,text,text,text,text,integer,text,text[]) to authenticated;
commit;
