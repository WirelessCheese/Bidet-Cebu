-- Libang 0.7.2: private or shared CRs, urinals, and clearer report reasons.
-- Run after 0.7. Everything already saved is kept. Safe to run more than once.
begin;

alter table public.rooms add column if not exists layout text not null default '' check (layout in ('', 'private', 'shared'));
alter table public.rooms add column if not exists urinals boolean check (urinals is null or layout = 'shared');

alter table public.reports drop constraint if exists reports_reason_check;
alter table public.reports add constraint reports_reason_check check (reason in ('gross', 'person', 'wrong', 'closed', 'spam', 'other'));

drop function if exists public.list_rooms();
create function public.list_rooms() returns table (id uuid, spot uuid, place text, type text, layout text, urinals boolean, at timestamptz, mine boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.spot, m.place, m.type, m.layout, m.urinals, m.at, coalesce(m.by = auth.uid(), false) from public.rooms m order by m.id;
$$;

drop function if exists public.edit_room(uuid, text, text);
create or replace function public.edit_room(target uuid, new_place text, new_type text, new_layout text default null, new_urinals boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  update public.rooms m set place = btrim(new_place), type = new_type, layout = coalesce(new_layout, m.layout),
    urinals = case when coalesce(new_layout, m.layout) = 'shared' and new_type in ('Men', 'All-gender')
      then case when new_layout is null then m.urinals else new_urinals end end
    where m.id = target and (m.by = me or public.is_admin());
  if not found then raise exception 'NOT_ALLOWED'; end if;
exception when unique_violation then raise exception 'SAME_CR';
end $$;

create or replace function public.save_rating(rating jsonb, room_data jsonb default null, spot_data jsonb default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); the_room uuid := (rating ->> 'room')::uuid; twin uuid; old public.reviews; new_id uuid;
begin
  if spot_data is not null then
    if (select count(*) from public.spots s where s.by = me and s.at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY'; end if;
    insert into public.spots (id, name, area, lat, lng, by) values ((spot_data ->> 'id')::uuid, btrim(spot_data ->> 'name'), left(btrim(coalesce(spot_data ->> 'area', '')), 120),
      (spot_data ->> 'lat')::double precision, (spot_data ->> 'lng')::double precision, me);
  end if;
  if room_data is not null then
    -- If someone already listed this exact CR, use theirs.
    select m.id into twin from public.rooms m where m.spot = (room_data ->> 'spot')::uuid and m.type = room_data ->> 'type'
      and lower(btrim(m.place)) = lower(btrim(room_data ->> 'place'));
    if twin is not null then the_room := twin;
    else
      if (select count(*) from public.rooms m where m.by = me and m.at > now() - interval '1 day') >= 60 then raise exception 'TOO_MANY'; end if;
      insert into public.rooms (id, spot, place, type, by) values (the_room, (room_data ->> 'spot')::uuid, btrim(room_data ->> 'place'), room_data ->> 'type', me);
    end if;
  end if;
  -- Anyone who rates can fill in a blank layout. Changing one takes whoever added the CR, or an admin.
  if rating ->> 'layout' in ('private', 'shared') then
    update public.rooms m set layout = rating ->> 'layout' where m.id = the_room and m.layout = '';
  end if;
  update public.rooms m set urinals = (rating ->> 'urinals')::boolean
    where m.id = the_room and m.urinals is null and m.layout = 'shared' and m.type in ('Men', 'All-gender') and rating ->> 'urinals' is not null;
  select * into old from public.reviews r where r.room = the_room and r.by = me;
  insert into public.reviews as r (room, by, kind, clean, pressure, cond, access, fee, text, soap, tissue, lock, pwd, anon)
  values (the_room, me, rating ->> 'kind', (rating ->> 'clean')::smallint, (rating ->> 'pressure')::smallint, (rating ->> 'cond')::smallint,
    rating ->> 'access', (rating ->> 'fee')::smallint, rating ->> 'text', (rating ->> 'soap')::boolean, (rating ->> 'tissue')::boolean,
    (rating ->> 'lock')::boolean, (rating ->> 'pwd')::boolean, (rating ->> 'anon')::boolean)
  on conflict (room, by) do update set kind = excluded.kind, clean = excluded.clean, pressure = excluded.pressure, cond = excluded.cond,
    access = excluded.access, fee = excluded.fee, text = excluded.text, soap = excluded.soap, tissue = excluded.tissue,
    lock = excluded.lock, pwd = excluded.pwd, anon = excluded.anon, at = now(),
    -- A fresh id when switching to or from anonymous, so the two can't be matched up.
    id = case when r.anon = excluded.anon then r.id else gen_random_uuid() end
  returning r.id into new_id;
  -- People vouched for what it said before, so changing the scores or comment clears the vouches.
  if old.id is not null and (old.kind, old.clean, old.pressure, old.cond, old.text) is distinct from
    (select (r.kind, r.clean, r.pressure, r.cond, r.text) from public.reviews r where r.id = new_id) then
    delete from public.vouches v where v.review = new_id;
  end if;
  return the_room;
end $$;

create or replace function public.merge_rooms(source uuid, target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() or source = target or not exists (select 1 from public.rooms m where m.id = target) then raise exception 'NOT_ALLOWED'; end if;
  -- Someone who rated both keeps their newer rating.
  delete from public.reviews a using public.reviews b where a.room = source and b.room = target and a.by = b.by and a.at <= b.at;
  delete from public.reviews b using public.reviews a where a.room = source and b.room = target and a.by = b.by;
  update public.reviews r set room = target where r.room = source;
  update public.photos f set room = target where f.room = source;
  -- Keep the layout if only the removed CR had one.
  update public.rooms t set layout = s.layout, urinals = case when t.type in ('Men', 'All-gender') then s.urinals end
    from public.rooms s where t.id = target and s.id = source and t.layout = '';
  delete from public.rooms m where m.id = source;
end $$;

revoke all on function public.list_rooms(), public.edit_room(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.list_rooms() to anon, authenticated;
grant execute on function public.edit_room(uuid, text, text, text, boolean) to authenticated;
update public.changes set n = n + 1 where one = true;

commit;
