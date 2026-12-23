-- Apply once, after 002_marketplace.sql. No identity or contact data in public results.
begin;
alter table public.profiles
  add column public_id uuid not null default gen_random_uuid() unique,
  add column verification_level integer not null default 1 check (verification_level between 1 and 3),
  add column status text not null default 'active' check (status in ('active','frozen')),
  add column completed_swaps integer not null default 0 check (completed_swaps >= 0);
alter table public.swap_ratings
  add column comment text check (char_length(comment) <= 240),
  add column reviewed_at timestamptz;
create index swap_reviews_by_member on public.swap_ratings (rated,reviewed_at desc);

-- Preserve history on upgrades. The trigger runs only on the transition to completed.
update public.profiles p set completed_swaps = (
  select count(*) from public.swaps s where s.status='completed' and p.id in (s.sender,s.recipient)
);
create function public.sw_count_completion()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  perform 1 from public.profiles where id in (new.sender,new.recipient) order by id for update;
  update public.profiles set completed_swaps=completed_swaps+1 where id in (new.sender,new.recipient);
  return new;
end $$;
revoke all on function public.sw_count_completion() from public,anonymous,authenticated;
create trigger count_swap_completion after update of status on public.swaps
  for each row when (old.status <> 'completed' and new.status='completed')
  execute function public.sw_count_completion();

-- Only the lookup function can use this view. No directory of all members.
create view public.public_profiles with (security_invoker=true,security_barrier=true) as
select p.public_id as id,p.display_name,p.area,p.verification_level,p.completed_swaps,
       stats.avg_rating,stats.rating_count
from public.profiles p
cross join lateral (
  select round(avg(r.stars),1) as avg_rating,count(*) as rating_count
  from public.swap_ratings r where r.rated=p.id
) stats
where p.accepted_at is not null and p.status='active';
revoke all on public.public_profiles from public,anonymous,authenticated;

-- A review is optional, public and unique per participant. The ratee comes from the swap.
create function public.sw_review(p_swap uuid, p_stars integer, p_comment text)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); body text:=nullif(btrim(p_comment),'');
begin
  if p_stars is null or p_stars not between 1 and 5 or char_length(body)>240 then
    raise exception 'Choose 1 to 5 stars and keep your review within 240 characters.';
  end if;
  if body ~* '(@|https?://|www[.]|([0-9][[:space:]().+-]*){7})' then
    raise exception 'Keep phone numbers, emails and links out of public reviews.';
  end if;
  insert into public.swap_ratings(swap_id,reviewer,rated,stars,comment,reviewed_at)
    select s.id,me,case when s.sender=me then s.recipient else s.sender end,p_stars,body,now()
    from public.swaps s where s.id=p_swap and s.status='completed' and me in(s.sender,s.recipient);
  if not found then raise exception 'Only participants can rate a completed swap.'; end if;
exception when unique_violation then raise exception 'You already reviewed this swap.';
end $$;
revoke all on function public.sw_review(uuid,integer,text) from public,anonymous,authenticated;
grant execute on function public.sw_review(uuid,integer,text) to authenticated;

-- Preserve the existing search parameters and ordering. Return the public ID only.
create or replace function public.sw_browse(p_term text,p_area text,p_category text,p_offset integer,
  p_id uuid,p_ids uuid[],p_sort text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(listing)), '[]'::jsonb) from (
 select i.id,i.title,i.description,i.category,i.condition,i.est_value_ugx,i.area,i.wants,
   i.created_at,i.photo,i.status,
   case when p.accepted_at is not null and p.status='active' then p.public_id end as member_id,
   p.verification_level,p.completed_swaps,coalesce(nullif(p.display_name,''),'SwapIt member') as member,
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

-- Swap participants can follow the same public link, even after handover.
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

-- The two public read functions are restricted to an explicit set of public fields.
create function public.sw_member(p_id uuid, p_offset integer)
returns jsonb language sql stable security definer set search_path='' as $$
  select to_jsonb(v) || jsonb_build_object(
    'reviews',coalesce((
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
revoke all on function public.sw_member(uuid,integer) from public,anonymous,authenticated;
grant execute on function public.sw_member(uuid,integer) to anonymous,authenticated;
commit;
