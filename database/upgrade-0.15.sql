-- Libang 0.15: "still true?" checks, opening hours, repeated photos, and "Posted nearby" on photos.
-- Run after 0.14. Keeps everything that's already saved. Safe to run more than once.
begin;

-- Minutes after midnight. 0 to 1440 means open all day. Empty means nobody has said.
alter table public.spots add column if not exists opens smallint;
alter table public.spots add column if not exists closes smallint;
alter table public.spots drop constraint if exists spots_hours_check;
alter table public.spots add constraint spots_hours_check check (
  (opens is null and closes is null) or (opens is not null and closes is not null and opens between 0 and 1439 and closes between 0 and 1440 and opens <> closes));

-- print: a fingerprint of what the photo looks like, to spot the same photo again. near: the person was at the place.
alter table public.photos add column if not exists print text;
alter table public.photos add column if not exists near boolean;
alter table public.photos drop constraint if exists photos_print_check;
alter table public.photos add constraint photos_print_check check (print ~ '^[0-9a-f]{64}$');

create table if not exists public.checks (
  room uuid not null references public.rooms (id) on delete cascade,
  by uuid not null references auth.users (id) on delete cascade,
  good boolean not null,
  at timestamptz not null default now(),
  primary key (room, by)
);
alter table public.checks enable row level security;
revoke all on public.checks from public, anon, authenticated;
drop trigger if exists bump on public.checks;
create trigger bump after insert or update or delete on public.checks for each statement execute function public.bump();

create or replace function public.check_room(target uuid, is_good boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  insert into public.checks as c (room, by, good) values (target, me, is_good)
    on conflict (room, by) do update set good = excluded.good, at = now();
end $$;

-- Anyone can fill in missing hours. Changing them takes whoever added the place, a Trusted person or an admin.
create or replace function public.set_hours(target uuid, new_opens int, new_closes int) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  update public.spots s set opens = new_opens, closes = new_closes
    where s.id = target and (s.opens is null or s.by = me or public.is_admin() or me in (select public.trusted_ids()));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

drop function if exists public.list_spots();
create function public.list_spots() returns table (id uuid, name text, area text, lat double precision, lng double precision, at timestamptz, mine boolean, opens smallint, closes smallint)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.area, s.lat, s.lng, s.at, coalesce(s.by = auth.uid(), false), s.opens, s.closes from public.spots s order by s.id;
$$;

-- checked: the last rating or "still true". doubts: people who said it changed since then.
drop function if exists public.list_rooms();
create function public.list_rooms() returns table (id uuid, spot uuid, place text, type text, layout text, urinals boolean, at timestamptz, mine boolean,
  checked timestamptz, doubts bigint, my_check boolean)
language sql stable security definer set search_path = '' as $$
  with ok as (
    select x.room, max(x.at) as at from (select r.room, r.at from public.reviews r union all select c.room, c.at from public.checks c where c.good) x group by x.room
  )
  select m.id, m.spot, m.place, m.type, m.layout, m.urinals, m.at, coalesce(m.by = auth.uid(), false), ok.at,
    (select count(*) from public.checks c where c.room = m.id and not c.good and (ok.at is null or c.at > ok.at)),
    (select c.good from public.checks c where c.room = m.id and c.by = auth.uid()
      and c.at > coalesce((select r.at from public.reviews r where r.room = m.id and r.by = c.by), '-infinity') and (c.good or ok.at is null or c.at > ok.at))
  from public.rooms m left join ok on ok.room = m.id order by m.id;
$$;

drop function if exists public.list_photos();
create function public.list_photos() returns table (
  id uuid, room uuid, path text, at timestamptz, hidden boolean, anon boolean, mine boolean, author text, avatar text, badge text, near boolean)
language sql stable security definer set search_path = '' as $$
  with t as materialized (select x as id from public.trusted_ids() x)
  select f.id, f.room, f.path, f.at, f.hidden, f.anon, coalesce(f.by = auth.uid(), false),
    case when not f.anon or public.is_admin() then p.username end,
    case when not f.anon then p.avatar end,
    case when f.anon then null when a.id is not null then 'admin' when f.by in (select t.id from t) then 'trusted' end,
    coalesce(f.near, false)
  from public.photos f left join public.profiles p on p.id = f.by left join public.admins a on a.id = f.by
  where (not f.hidden or f.by = auth.uid() or public.is_admin())
    and exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = f.path)
  order by f.id;
$$;

-- Turns away a photo that looks the same as one already posted, even if it was resized or saved again.
drop function if exists public.new_photo(uuid, boolean);
create or replace function public.new_photo(target_room uuid, as_anon boolean, look text default null, was_near boolean default false) returns table (id uuid, path text)
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); fresh uuid := gen_random_uuid();
begin
  if (select count(*) from public.photos f where f.by = me and f.at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY'; end if;
  if look is not null and look !~ '^[0-9a-f]{64}$' then look := null; end if;
  -- Only photos whose file really arrived count, so trying again after a failed upload works.
  if look is not null and exists (select 1 from public.photos f where f.print is not null
      and length(replace(((('x' || f.print)::bit(256)) # (('x' || look)::bit(256)))::text, '0', '')) <= 16
      and exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = f.path)) then raise exception 'SAME_PHOTO'; end if;
  insert into public.photos (id, room, by, path, anon, print, near) values (fresh, target_room, me, gen_random_uuid()::text, as_anon, look, was_near);
  return query select f.id, f.path from public.photos f where f.id = fresh;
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

create or replace function public.merge_spots(source uuid, target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m record; twin uuid;
begin
  if not public.is_admin() or source = target or not exists (select 1 from public.spots s where s.id = target) then raise exception 'NOT_ALLOWED'; end if;
  for m in select * from public.rooms x where x.spot = source loop
    select x.id into twin from public.rooms x where x.spot = target and x.type = m.type and lower(btrim(x.place)) = lower(btrim(m.place));
    if twin is null then update public.rooms x set spot = target where x.id = m.id;
    else perform public.merge_rooms(m.id, twin); end if;
  end loop;
  update public.spots t set opens = s.opens, closes = s.closes from public.spots s where t.id = target and s.id = source and t.opens is null;
  delete from public.spots s where s.id = source;
end $$;

create or replace function public.clear_person(person uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.reviews r where r.by = person;
  delete from public.photos f where f.by = person;
  delete from public.vouches v where v.by = person;
  delete from public.checks c where c.by = person;
  delete from public.reports x where x.by = person;
  delete from public.rooms m where m.by = person and not exists (select 1 from public.reviews r where r.room = m.id) and not exists (select 1 from public.photos f where f.room = m.id);
  delete from public.spots s where s.by = person and not exists (select 1 from public.rooms m where m.spot = s.id);
end $$;

-- Backups include the checks too.
create or replace function public.dump_data() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('made', now(),
    'spots', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.spots x), 'rooms', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.rooms x),
    'reviews', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.reviews x), 'photos', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.photos x),
    'vouches', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.vouches x),
    'checks', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.checks x), 'reports', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.reports x),
    'profiles', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.profiles x), 'admins', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.admins x));
$$;
create or replace function public.restore_data(j jsonb) returns text language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles select x.* from jsonb_populate_recordset(null::public.profiles, j -> 'profiles') x
    where x.id in (select id from auth.users) on conflict do nothing;
  insert into public.admins select x.* from jsonb_populate_recordset(null::public.admins, j -> 'admins') x
    where x.id in (select id from auth.users) on conflict do nothing;
  insert into public.spots select (jsonb_populate_record(x, jsonb_build_object('by', (select u.id from auth.users u where u.id = x.by)))).*
    from jsonb_populate_recordset(null::public.spots, j -> 'spots') x on conflict do nothing;
  insert into public.rooms select (jsonb_populate_record(x, jsonb_build_object('by', (select u.id from auth.users u where u.id = x.by)))).*
    from jsonb_populate_recordset(null::public.rooms, j -> 'rooms') x
    where x.spot in (select id from public.spots) on conflict do nothing;
  insert into public.reviews select x.* from jsonb_populate_recordset(null::public.reviews, j -> 'reviews') x
    where x.by in (select id from auth.users) and x.room in (select id from public.rooms) on conflict do nothing;
  insert into public.photos select x.* from jsonb_populate_recordset(null::public.photos, j -> 'photos') x
    where x.by in (select id from auth.users) and x.room in (select id from public.rooms)
      and x.path in (select name from storage.objects where bucket_id = 'photos') on conflict do nothing;
  insert into public.vouches select x.* from jsonb_populate_recordset(null::public.vouches, j -> 'vouches') x
    where x.by in (select id from auth.users) and x.review in (select id from public.reviews) on conflict do nothing;
  insert into public.checks select x.* from jsonb_populate_recordset(null::public.checks, j -> 'checks') x
    where x.by in (select id from auth.users) and x.room in (select id from public.rooms) on conflict do nothing;
  insert into public.reports select x.* from jsonb_populate_recordset(null::public.reports, j -> 'reports') x
    where x.by in (select id from auth.users) and (x.photo in (select id from public.photos) or x.review in (select id from public.reviews) or x.spot in (select id from public.spots)) on conflict do nothing;
  return (select count(*) from public.spots) || ' places, ' || (select count(*) from public.rooms) || ' CRs, ' || (select count(*) from public.reviews) || ' ratings, '
    || (select count(*) from public.photos) || ' photos';
end $$;

revoke all on function public.check_room(uuid, boolean), public.set_hours(uuid, int, int), public.list_spots(), public.list_rooms(), public.list_photos(),
  public.new_photo(uuid, boolean, text, boolean) from public, anon, authenticated;
grant execute on function public.list_spots(), public.list_rooms(), public.list_photos() to anon, authenticated;
grant execute on function public.check_room(uuid, boolean), public.set_hours(uuid, int, int), public.new_photo(uuid, boolean, text, boolean) to authenticated;
commit;
