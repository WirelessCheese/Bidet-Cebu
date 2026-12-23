-- Bidet Cebu 0.6: CRs inside places, photos, reports, editing and merging.
-- Run once in Supabase > SQL Editor, after 0.5. Existing places and ratings are kept.
begin;

-- Times are now set by the functions below, so moving a rating doesn't change its date.
drop trigger spots_stamp on public.spots;
drop trigger reviews_stamp on public.reviews;
drop function public.stamp();

-- One place (a pin) can have many CRs.
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  spot uuid not null references public.spots (id) on delete cascade,
  place text not null default '' check (char_length(place) <= 140),
  type text not null default '' check (type in ('', 'Men', 'Women', 'All-gender', 'PWD')),
  by uuid references auth.users (id) on delete set null,
  at timestamptz not null default now()
);
create unique index rooms_same on public.rooms (spot, type, lower(btrim(place)));

-- Move ratings from places to CRs.
insert into public.rooms (spot, place, type, by, at)
  select distinct s.id, btrim(s.note), r.room, s.by, s.at from public.reviews r join public.spots s on s.id = r.spot;
alter table public.reviews rename column room to old_room;
alter table public.reviews add column room uuid references public.rooms (id) on delete cascade;
update public.reviews r set room = m.id from public.rooms m where m.spot = r.spot and m.type = r.old_room;
alter table public.reviews drop constraint reviews_pkey;
alter table public.reviews alter column room set not null;
alter table public.reviews add primary key (room, by);
drop function public.list_reviews();
drop function public.list_spots();
drop function public.save_rating(jsonb, jsonb);
drop function public.delete_spot(uuid);
alter table public.reviews drop column spot, drop column old_room;
alter table public.spots drop column note;

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  room uuid not null references public.rooms (id) on delete cascade,
  by uuid not null references auth.users (id) on delete cascade,
  path text not null unique,
  anon boolean not null default false,
  hidden boolean not null default false,
  at timestamptz not null default now()
);
create index photos_room on public.photos (room);

create table public.reports (
  by uuid not null references auth.users (id) on delete cascade,
  photo uuid references public.photos (id) on delete cascade,
  review uuid references public.reviews (id) on update cascade on delete cascade,
  spot uuid references public.spots (id) on delete cascade,
  reason text not null check (reason in ('gross', 'person', 'wrong', 'spam', 'other')),
  resolved boolean not null default false,
  at timestamptz not null default now(),
  check (num_nonnulls(photo, review, spot) = 1),
  unique (by, photo), unique (by, review), unique (by, spot)
);

alter table public.rooms enable row level security;
alter table public.photos enable row level security;
alter table public.reports enable row level security;
revoke all on public.rooms, public.photos, public.reports from public, anon, authenticated;

-- Reading ------------------------------------------------------------------

create function public.list_spots() returns table (id uuid, name text, lat double precision, lng double precision, at timestamptz, mine boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.lat, s.lng, s.at, coalesce(s.by = auth.uid(), false) from public.spots s order by s.id;
$$;

create function public.list_rooms() returns table (id uuid, spot uuid, place text, type text, at timestamptz, mine boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.spot, m.place, m.type, m.at, coalesce(m.by = auth.uid(), false) from public.rooms m order by m.id;
$$;

-- author is empty for anonymous posts, except for admins, who need it to stop abuse.
create function public.list_reviews() returns table (
  id uuid, room uuid, at timestamptz, kind text, clean smallint, pressure smallint, cond smallint, access text, fee smallint,
  text text, soap boolean, tissue boolean, lock boolean, pwd boolean, anon boolean, mine boolean, author text, avatar text, badge text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.room, r.at, r.kind, r.clean, r.pressure, r.cond, r.access, r.fee, r.text, r.soap, r.tissue, r.lock, r.pwd,
    r.anon, coalesce(r.by = auth.uid(), false),
    case when not r.anon or public.is_admin() then p.username end,
    case when not r.anon then p.avatar end,
    case when not r.anon and a.id is not null then 'admin' end
  from public.reviews r left join public.profiles p on p.id = r.by left join public.admins a on a.id = r.by order by r.id;
$$;

create function public.list_photos() returns table (
  id uuid, room uuid, path text, at timestamptz, hidden boolean, anon boolean, mine boolean, author text, avatar text, badge text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.room, f.path, f.at, f.hidden, f.anon, coalesce(f.by = auth.uid(), false),
    case when not f.anon or public.is_admin() then p.username end,
    case when not f.anon then p.avatar end,
    case when not f.anon and a.id is not null then 'admin' end
  from public.photos f left join public.profiles p on p.id = f.by left join public.admins a on a.id = f.by
  where (not f.hidden or f.by = auth.uid() or public.is_admin())
    and exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = f.path)
  order by f.id;
$$;

create function public.list_reports() returns table (kind text, target uuid, spot uuid, room uuid, people bigint, reasons text[], at timestamptz, hidden boolean)
language sql stable security definer set search_path = '' as $$
  select case when x.photo is not null then 'photo' when x.review is not null then 'review' else 'spot' end,
    coalesce(x.photo, x.review, x.spot), coalesce(m.spot, x.spot), m.id, count(*), array_agg(distinct x.reason), max(x.at), coalesce(bool_or(f.hidden), false)
  from public.reports x left join public.photos f on f.id = x.photo left join public.reviews r on r.id = x.review
    left join public.rooms m on m.id = coalesce(f.room, r.room)
  where not x.resolved and public.is_admin()
  group by 1, 2, 3, 4 order by 2;
$$;

-- Writing ------------------------------------------------------------------

-- Saves a rating, with its new CR and new place if there are any. All of it saves or none does.
create function public.save_rating(rating jsonb, room_data jsonb default null, spot_data jsonb default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); the_room uuid := (rating ->> 'room')::uuid; twin uuid;
begin
  if spot_data is not null then
    if (select count(*) from public.spots s where s.by = me and s.at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY'; end if;
    insert into public.spots (id, name, lat, lng, by) values ((spot_data ->> 'id')::uuid, btrim(spot_data ->> 'name'),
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
  insert into public.reviews as r (room, by, kind, clean, pressure, cond, access, fee, text, soap, tissue, lock, pwd, anon)
  values (the_room, me, rating ->> 'kind', (rating ->> 'clean')::smallint, (rating ->> 'pressure')::smallint, (rating ->> 'cond')::smallint,
    rating ->> 'access', (rating ->> 'fee')::smallint, rating ->> 'text', (rating ->> 'soap')::boolean, (rating ->> 'tissue')::boolean,
    (rating ->> 'lock')::boolean, (rating ->> 'pwd')::boolean, (rating ->> 'anon')::boolean)
  on conflict (room, by) do update set kind = excluded.kind, clean = excluded.clean, pressure = excluded.pressure, cond = excluded.cond,
    access = excluded.access, fee = excluded.fee, text = excluded.text, soap = excluded.soap, tissue = excluded.tissue,
    lock = excluded.lock, pwd = excluded.pwd, anon = excluded.anon, at = now(),
    -- A fresh id when switching to or from anonymous, so the two can't be matched up.
    id = case when r.anon = excluded.anon then r.id else gen_random_uuid() end;
  return the_room;
end $$;

create function public.edit_spot(target uuid, new_name text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  update public.spots s set name = btrim(new_name) where s.id = target and (s.by = me or public.is_admin());
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

create function public.edit_room(target uuid, new_place text, new_type text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  update public.rooms m set place = btrim(new_place), type = new_type where m.id = target and (m.by = me or public.is_admin());
  if not found then raise exception 'NOT_ALLOWED'; end if;
exception when unique_violation then raise exception 'SAME_CR';
end $$;

-- You can delete a place or CR you added until someone else posts in it. Admins can delete any.
create function public.delete_room(target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  delete from public.rooms m where m.id = target and (public.is_admin() or (m.by = me
    and not exists (select 1 from public.reviews r where r.room = m.id and r.by <> me)
    and not exists (select 1 from public.photos f where f.room = m.id and f.by <> me)));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

create function public.delete_spot(target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  delete from public.spots s where s.id = target and (public.is_admin() or (s.by = me
    and not exists (select 1 from public.rooms m where m.spot = s.id and (m.by is distinct from me
      or exists (select 1 from public.reviews r where r.room = m.id and r.by <> me)
      or exists (select 1 from public.photos f where f.room = m.id and f.by <> me)))));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- Reserves a name for a photo. Only the person who reserved it can upload to it.
create function public.new_photo(target_room uuid, as_anon boolean) returns table (id uuid, path text)
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); fresh uuid := gen_random_uuid();
begin
  if (select count(*) from public.photos f where f.by = me and f.at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY'; end if;
  insert into public.photos (id, room, by, path, anon) values (fresh, target_room, me, gen_random_uuid() || '.jpg', as_anon);
  return query select f.id, f.path from public.photos f where f.id = fresh;
end $$;

create function public.delete_photo(target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  delete from public.photos f where f.id = target and (f.by = me or public.is_admin());
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- Two different people reporting a photo hides it until an admin looks.
create function public.report(kind text, target uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  insert into public.reports (by, photo, review, spot, reason) values (me, case when kind = 'photo' then target end,
    case when kind = 'review' then target end, case when kind = 'spot' then target end, why) on conflict do nothing;
  if kind = 'photo' and (select count(*) from public.reports x where x.photo = target and not x.resolved) >= 2 then
    update public.photos f set hidden = true where f.id = target;
  end if;
end $$;

-- Admin only: the report was wrong, so keep the post. The same people can't report it again.
create function public.keep_reported(target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  update public.reports x set resolved = true where target in (x.photo, x.review, x.spot);
  update public.photos f set hidden = false where f.id = target;
end $$;

-- Admin only: move everything from one CR or place into another, then remove the empty one.
create function public.merge_rooms(source uuid, target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() or source = target or not exists (select 1 from public.rooms m where m.id = target) then raise exception 'NOT_ALLOWED'; end if;
  -- Someone who rated both keeps their newer rating.
  delete from public.reviews a using public.reviews b where a.room = source and b.room = target and a.by = b.by and a.at <= b.at;
  delete from public.reviews b using public.reviews a where a.room = source and b.room = target and a.by = b.by;
  update public.reviews r set room = target where r.room = source;
  update public.photos f set room = target where f.room = source;
  delete from public.rooms m where m.id = source;
end $$;

create function public.merge_spots(source uuid, target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m record; twin uuid;
begin
  if not public.is_admin() or source = target or not exists (select 1 from public.spots s where s.id = target) then raise exception 'NOT_ALLOWED'; end if;
  for m in select * from public.rooms x where x.spot = source loop
    select x.id into twin from public.rooms x where x.spot = target and x.type = m.type and lower(btrim(x.place)) = lower(btrim(m.place));
    if twin is null then update public.rooms x set spot = target where x.id = m.id;
    else perform public.merge_rooms(m.id, twin); end if;
  end loop;
  delete from public.spots s where s.id = source;
end $$;

-- Photo files --------------------------------------------------------------

-- Private bucket: hidden and deleted photos can't be opened, even with an old link.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 1048576, array['image/jpeg']);

create function public.can_see_photo(file text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.photos f where f.path = file and (not f.hidden or f.by = auth.uid() or public.is_admin()));
$$;
create function public.can_upload_photo(file text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.photos f where f.path = file and f.by = auth.uid() and f.at > now() - interval '1 hour');
$$;
create function public.can_delete_photo(file text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.photos f where f.path = file and (f.by = auth.uid() or public.is_admin()));
$$;
create policy "bidet see photo" on storage.objects for select to anon, authenticated using (bucket_id = 'photos' and public.can_see_photo(name));
create policy "bidet add photo" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and public.can_upload_photo(name));
create policy "bidet delete photo" on storage.objects for delete to authenticated using (bucket_id = 'photos' and public.can_delete_photo(name));

-- Who can call what --------------------------------------------------------

revoke all on function public.list_spots(), public.list_rooms(), public.list_reviews(), public.list_photos(), public.list_reports(),
  public.save_rating(jsonb, jsonb, jsonb), public.edit_spot(uuid, text), public.edit_room(uuid, text, text), public.delete_room(uuid), public.delete_spot(uuid),
  public.new_photo(uuid, boolean), public.delete_photo(uuid), public.report(text, uuid, text), public.keep_reported(uuid),
  public.merge_rooms(uuid, uuid), public.merge_spots(uuid, uuid),
  public.can_see_photo(text), public.can_upload_photo(text), public.can_delete_photo(text) from public, anon, authenticated;
grant execute on function public.list_spots(), public.list_rooms(), public.list_reviews(), public.list_photos(), public.can_see_photo(text) to anon, authenticated;
grant execute on function public.list_reports(), public.save_rating(jsonb, jsonb, jsonb), public.edit_spot(uuid, text), public.edit_room(uuid, text, text),
  public.delete_room(uuid), public.delete_spot(uuid), public.new_photo(uuid, boolean), public.delete_photo(uuid), public.report(text, uuid, text),
  public.keep_reported(uuid), public.merge_rooms(uuid, uuid), public.merge_spots(uuid, uuid),
  public.can_upload_photo(text), public.can_delete_photo(text) to authenticated;

commit;
