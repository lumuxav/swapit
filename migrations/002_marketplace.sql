-- Run after 001 using the same table owner. All writes use the caller's Neon identity.
begin;
alter table public.items add column if not exists category text not null default 'Other';
alter table public.items add column if not exists photo text;
alter table public.profiles add column if not exists accepted_at timestamptz;
alter table public.items add column if not exists updated_at timestamptz not null default now();

create table if not exists public.swaps (
  id uuid primary key default gen_random_uuid(),
  offered uuid not null references public.items on delete cascade,
  wanted uuid not null references public.items on delete cascade,
  sender uuid not null references neon_auth."user" on delete cascade,
  recipient uuid not null references neon_auth."user" on delete cascade,
  place text not null check(char_length(place) between 3 and 100),
  note text not null check(char_length(note) <= 300),
  status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled','completed')),
  sender_confirmed boolean not null default false,
  recipient_confirmed boolean not null default false,
  changed_at timestamptz not null default now(),
  check (sender <> recipient and offered <> wanted)
);
create unique index if not exists swap_one_pair on public.swaps
  (least(offered,wanted),greatest(offered,wanted)) where status in ('pending','accepted');
create index if not exists swap_sender on public.swaps(sender,changed_at desc);
create index if not exists swap_recipient on public.swaps(recipient,changed_at desc);
create index if not exists item_owner on public.items(owner_id);
create table if not exists public.swap_messages(
  id bigint generated always as identity primary key,
  swap_id uuid not null references public.swaps on delete cascade,
  author uuid not null references neon_auth."user" on delete cascade,
  body text not null check(char_length(trim(body)) between 1 and 500),
  sent_at timestamptz not null default now()
);
create index if not exists swap_chat on public.swap_messages(swap_id,id desc);
create table if not exists public.swap_reports(
  item_id uuid references public.items on delete cascade,
  reporter uuid references neon_auth."user" on delete cascade,
  reason text not null check(char_length(trim(reason)) between 3 and 300),
  reported_at timestamptz not null default now(),
  primary key(item_id,reporter)
);
create table if not exists public.swap_ratings(
  swap_id uuid references public.swaps on delete cascade,
  reviewer uuid references neon_auth."user" on delete cascade,
  rated uuid references neon_auth."user" on delete cascade,
  stars smallint not null check(stars between 1 and 5),
  primary key(swap_id,reviewer)
);
alter table public.swaps enable row level security;
alter table public.swap_messages enable row level security;
alter table public.swap_reports enable row level security;
alter table public.swap_ratings enable row level security;
revoke all on public.swaps,public.swap_messages,public.swap_reports,public.swap_ratings
  from public,anonymous,authenticated;
-- Do not let a direct table write bypass reservations, timestamps or profile consent.
revoke all on public.profiles,public.items from public,anonymous,authenticated;
grant select on public.profiles to authenticated;
grant select(id,title,description,condition,est_value_ugx,wants,area,status,created_at,category,photo)
  on public.items to anonymous,authenticated;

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
 phone=excluded.phone,accepted_at=coalesce(public.profiles.accepted_at,now());
end $$;

-- Public projection. Only open listings and public names, never phone or email.
create or replace function public.sw_browse(p_term text,p_area text,p_category text,p_offset integer,
  p_id uuid,p_ids uuid[],p_sort text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(listing)), '[]'::jsonb) from (
 select i.id,i.title,i.description,i.category,i.condition,i.est_value_ugx,i.area,i.wants,
   i.created_at,i.photo,i.status,coalesce(nullif(p.display_name,''),'SwapIt member') as member,
   coalesce(i.owner_id=auth.uid(),false) as mine,
   (select round(avg(stars),1) from public.swap_ratings r where r.rated=i.owner_id) as rating
 from public.items i left join public.profiles p on p.id=i.owner_id
 where i.status='open' and (p_id is null or i.id=p_id) and (p_ids is null or i.id=any(p_ids))
   and (p_category='' or p_category=i.category)
   and (p_area='' or strpos(lower(coalesce(i.area,'')),lower(left(trim(p_area),60)))>0)
   and (p_term='' or strpos(lower(concat_ws(' ',i.title,i.wants,i.description,i.category,i.area,i.condition)),
      lower(left(trim(p_term),100)))>0)
 order by case when p_sort='low' then i.est_value_ugx end,
          case when p_sort='high' then i.est_value_ugx end desc nulls last,
          i.created_at desc,i.id limit 13 offset greatest(p_offset,0)
 ) listing;
$$;
create index if not exists rating_owner on public.swap_ratings(rated);
-- Details of private conversations are scoped to the two participants.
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
   'name',coalesce(p.display_name,'SwapIt member'),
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

-- Serialize each transition by first locking involved listings in consistent UUID order.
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
   if (select count(*) from public.items where owner_id=me and status in ('open','reserved'))>=20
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

create or replace function public.sw_close(p_item uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.items set status='closed',updated_at=now() where id=p_item and owner_id=auth.uid() and status='open';
 if not found then raise exception 'This listing is unavailable.'; end if;
 update public.swaps set status='cancelled',changed_at=now() where status='pending' and p_item in (offered,wanted);
end $$;

create or replace function public.sw_offer(p_offer uuid,p_want uuid,p_place text,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); other_id uuid; result uuid;
begin
 perform 1 from public.items where id in (p_offer,p_want) order by id for update;
 select owner_id into other_id from public.items where id=p_want and status='open';
 if me is null or other_id is null or other_id=me or not exists(
   select from public.items where id=p_offer and owner_id=me and status='open')
 then raise exception 'Choose two available listings owned by different people.'; end if;
 if not exists(select from public.profiles where id=me and accepted_at is not null)
 then raise exception 'Complete your profile first.'; end if;
 insert into public.swaps(sender,recipient,offered,wanted,place,note)
 values(me,other_id,p_offer,p_want,trim(p_place),trim(p_note)) returning id into result;
 return result;
exception when unique_violation then raise exception 'A proposal for this pair already exists.';
end $$;

create or replace function public.sw_act(p_swap uuid,p_action text)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); s public.swaps%rowtype; n integer;
begin
 select * into s from public.swaps where id=p_swap and me in (sender,recipient);
 if not found then raise exception 'Swap unavailable.'; end if;
 perform 1 from public.items where id in(s.offered,s.wanted) order by id for update;
 select * into s from public.swaps where id=p_swap for update;
 if s.status='pending' and p_action='accept' and me=s.recipient then
   update public.items set status='reserved',updated_at=now() where id in (s.offered,s.wanted) and status='open';
   get diagnostics n = row_count;
   if n<>2
    then raise exception 'Listing unavailable.'; end if;
   update public.swaps set status='declined',changed_at=now() where id<>s.id and status='pending'
      and (offered in(s.offered,s.wanted) or wanted in(s.offered,s.wanted));
   update public.swaps set status='accepted',changed_at=now() where id=s.id;
 elsif s.status='pending' and ((p_action='decline' and me=s.recipient) or (p_action='cancel' and me=s.sender)) then
   update public.swaps set status=case when p_action='cancel' then 'cancelled' else 'declined' end,changed_at=now() where id=s.id;
 elsif s.status='accepted' and p_action='cancel' and not (s.sender_confirmed or s.recipient_confirmed) then
   update public.items set status='open',updated_at=now() where id in(s.offered,s.wanted);
   update public.swaps set status='cancelled',changed_at=now() where id=s.id;
 elsif s.status='accepted' and p_action='confirm' then
   update public.swaps set sender_confirmed=sender_confirmed or me=sender,
     recipient_confirmed=recipient_confirmed or me=recipient,changed_at=now() where id=s.id returning * into s;
   if s.sender_confirmed and s.recipient_confirmed then
    update public.items set status='swapped',updated_at=now() where id in(s.offered,s.wanted);
    update public.swaps set status='completed',changed_at=now() where id=s.id;
   end if;
 else raise exception 'That action is no longer available.'; end if;
end $$;

create or replace function public.sw_message(p_swap uuid,p_text text)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.swaps set changed_at=now() where status='accepted' and id=p_swap and auth.uid() in (sender,recipient);
 if not found then raise exception 'Chat is available only on accepted swaps.'; end if;
 insert into public.swap_messages(swap_id,author,body) values(p_swap,auth.uid(),trim(p_text));
end $$;
create or replace function public.sw_rate(p_swap uuid,p_stars integer)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 insert into public.swap_ratings(swap_id,reviewer,rated,stars)
 select id,me,case when sender=me then recipient else sender end,p_stars from public.swaps
 where id=p_swap and status='completed' and me in(sender,recipient);
 if not found then raise exception 'Only completed swaps can be rated.'; end if;
end $$;
create or replace function public.sw_report(p_item uuid,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.swap_reports(item_id,reporter,reason)
 select id,auth.uid(),trim(p_reason) from public.items where id=p_item and status='open' and owner_id<>auth.uid()
 on conflict (item_id,reporter) do update set reason=excluded.reason,reported_at=now();
 if not found then raise exception 'Listing unavailable.'; end if;
end $$;

do $$
declare f regprocedure;
begin
 foreach f in array array[
 'public.sw_publish_profile(text,text,text,boolean)'::regprocedure,
 'public.sw_dashboard()'::regprocedure,
 'public.sw_browse(text,text,text,integer,uuid,uuid[],text)'::regprocedure,
 'public.sw_save_item(uuid,text,text,text,text,text,text,integer,text)'::regprocedure,
 'public.sw_close(uuid)'::regprocedure,
 'public.sw_offer(uuid,uuid,text,text)'::regprocedure,
 'public.sw_act(uuid,text)'::regprocedure,
 'public.sw_message(uuid,text)'::regprocedure,
 'public.sw_report(uuid,text)'::regprocedure,
 'public.sw_rate(uuid,integer)'::regprocedure] loop
 execute format('revoke all on function %s from public, anonymous, authenticated',f);
 execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
grant execute on function public.sw_browse(text,text,text,integer,uuid,uuid[],text) to anonymous;
commit;
