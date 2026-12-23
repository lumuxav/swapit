begin;
-- Keep photos and private IDs out of the matching graph.
create function public.sw_catalog(p_after uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb)
 from (select i.id,i.title,i.wants,i.category,i.area,i.est_value_ugx,
 p.public_id as member_id,p.display_name as member,i.owner_id=auth.uid() as mine
 from public.items i join public.profiles p on p.id=i.owner_id
 where auth.uid() is not null and i.status='open' and p.status='active' and p.accepted_at is not null
 and (p_after is null or i.id>p_after) order by i.id limit 250) q;
$$;
-- In a cycle each member receives the next listing. Array positions are immutable.
create table public.swap_chains(
 id uuid primary key default gen_random_uuid(),
 items uuid[] not null check(cardinality(items)=3),
 members uuid[] not null check(cardinality(members)=3),
 approved uuid[] not null, confirmed uuid[] not null default '{}',
 status text not null default 'pending' check(status in ('pending','accepted','completed','cancelled','declined','disputed')),
 place text not null check(length(btrim(place)) between 3 and 100),
 meet_code text, changed_at timestamptz not null default now()
);
alter table public.swap_chains enable row level security;
revoke all on public.swap_chains from public,anonymous,authenticated;
create index chain_members on public.swap_chains using gin(members);
create index chain_items on public.swap_chains using gin(items);

create function public.sw_chain_start(p_first uuid,p_second uuid,p_third uuid,p_place text)
returns uuid language plpgsql security definer set search_path='' as $$
declare ids uuid[]:=array[p_first,p_second,p_third]; people uuid[]; result uuid;
begin
 perform 1 from public.items where id=any(ids) order by id for update;
 select array_agg(i.owner_id order by array_position(ids,i.id)) into people
 from public.items i join public.profiles p on p.id=i.owner_id
 where i.id=any(ids) and i.status='open' and p.status='active' and p.accepted_at is not null;
 if people[1] is distinct from auth.uid() or auth.uid() is null or (select count(distinct x) from unnest(people) x)<>3
 then raise exception 'Choose three open items from three different people, starting with yours.'; end if;
 if exists(select from public.swap_chains where items @> ids and status in ('pending','accepted'))
 then raise exception 'These items already have a three-way proposal.'; end if;
 insert into public.swap_chains(items,members,approved,place) values(ids,people,array[auth.uid()],btrim(p_place)) returning id into result;
 return result;
end $$;

create function public.sw_chain_act(p_chain uuid,p_action text,p_code text)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); c public.swap_chains%rowtype; n integer;
begin
 select * into c from public.swap_chains where id=p_chain and me=any(members);
 if not found then raise exception 'Swap unavailable.'; end if;
 perform 1 from public.items where id=any(c.items) order by id for update;
 select * into c from public.swap_chains where id=p_chain for update;
 if p_action='accept' and c.status='pending' and not me=any(c.approved) then
  update public.swap_chains set approved=array_append(approved,me),changed_at=now() where id=c.id returning * into c;
  if cardinality(c.approved)=3 then
   update public.swap_chains set status='accepted',meet_code=public.sw_new_code() where id=c.id;
   update public.items set status='reserved',updated_at=now() where id=any(c.items) and status='open';
   get diagnostics n=row_count;
   if n<>3 then raise exception 'One of these listings is no longer available.'; end if;
   update public.swaps set status='declined',changed_at=now() where status='pending' and (offered=any(c.items) or wanted=any(c.items));
  end if;
 elsif p_action='cancel' and c.status in ('pending','accepted') and cardinality(c.confirmed)=0 then
  if c.status='accepted' then update public.items set status='open',updated_at=now() where id=any(c.items); end if;
  update public.swap_chains set status=case when me=any(c.approved) then 'cancelled' else 'declined' end,changed_at=now() where id=c.id;
 elsif p_action='confirm' and c.status='accepted' and not me=any(c.confirmed) then
  if p_code is null or p_code is distinct from c.meet_code then raise exception 'Compare the six-digit codes.'; end if;
  update public.swap_chains set confirmed=array_append(confirmed,me),changed_at=now() where id=c.id returning * into c;
  if cardinality(c.confirmed)=3 then
   update public.items set status='swapped',updated_at=now() where id=any(c.items);
   update public.swap_chains set status='completed' where id=c.id;
   perform 1 from public.profiles where id=any(c.members) order by id for update;
   update public.profiles set completed_swaps=completed_swaps+1 where id=any(c.members);
  end if;
 else raise exception 'That action is no longer available.'; end if;
end $$;
-- Edits, closure and competing reservations invalidate old terms.
create function public.sw_expire_chains() returns trigger language plpgsql set search_path='' as $$
begin
 update public.swap_chains set status='cancelled',changed_at=now() where status='pending' and items @> array[old.id];
 return new;
end $$;
revoke all on function public.sw_expire_chains() from public,anonymous,authenticated;
create trigger expire_chains after update on public.items for each row when (old.status='open') execute function public.sw_expire_chains();

create function public.sw_chains() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',c.id,'status',c.status,'place',c.place,'approved',auth.uid()=any(c.approved),
  'approvals',cardinality(c.approved),'confirmed',auth.uid()=any(c.confirmed),
  'confirmations',cardinality(c.confirmed),'code',case when c.status='accepted' then c.meet_code end,
  'legs',(select jsonb_agg(jsonb_build_object('name',p.display_name,'member_id',p.public_id,'mine',p.id=auth.uid(),
    'give',a.title,'receive',b.title,'value',a.est_value_ugx) order by k)
    from generate_series(1,3) k join public.profiles p on p.id=c.members[k]
    join public.items a on a.id=c.items[k] join public.items b on b.id=c.items[1+k%3])
 ) order by c.changed_at desc),'[]'::jsonb) from public.swap_chains c where auth.uid()=any(c.members);
$$;
revoke all on function public.sw_catalog(uuid) from public,anonymous,authenticated;
grant execute on function public.sw_catalog(uuid) to authenticated;
revoke all on function public.sw_chain_start(uuid,uuid,uuid,text) from public,anonymous,authenticated;
grant execute on function public.sw_chain_start(uuid,uuid,uuid,text) to authenticated;
revoke all on function public.sw_chain_act(uuid,text,text) from public,anonymous,authenticated;
grant execute on function public.sw_chain_act(uuid,text,text) to authenticated;
revoke all on function public.sw_chains() from public,anonymous,authenticated;
grant execute on function public.sw_chains() to authenticated;
commit;
