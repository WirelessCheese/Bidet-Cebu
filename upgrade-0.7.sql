-- Libang 0.7: worldwide map, profiles, vouches, Trusted, backup and lighter loading.
-- Run once in Supabase > SQL Editor, after 0.6. Everything already saved is kept.
begin;

-- Worldwide ----------------------------------------------------------------
alter table public.spots drop constraint spots_lat_check, drop constraint spots_lng_check;
alter table public.spots add constraint spots_lat_check check (lat between -85 and 85), add constraint spots_lng_check check (lng between -180 and 180);
alter table public.spots add column area text not null default '' check (char_length(area) <= 120);

-- Vouches and trust --------------------------------------------------------
create table public.vouches (
  review uuid not null references public.reviews (id) on update cascade on delete cascade,
  by uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (review, by)
);
-- An admin's choice: true = Trusted, false = never, empty = decided by vouches.
alter table public.profiles add column trust boolean;

-- Counts changes, so the site only downloads everything again when something is new.
create table public.changes (one boolean primary key default true check (one), n bigint not null default 1);
insert into public.changes default values;
alter table public.vouches enable row level security;
alter table public.changes enable row level security;
revoke all on public.vouches, public.changes from public, anon, authenticated;

create function public.bump() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.changes set n = n + 1 where one = true;
  return null;
end $$;
create trigger bump after insert or update or delete on public.spots for each statement execute function public.bump();
create trigger bump after insert or update or delete on public.rooms for each statement execute function public.bump();
create trigger bump after insert or update or delete on public.reviews for each statement execute function public.bump();
create trigger bump after insert or update or delete on public.photos for each statement execute function public.bump();
create trigger bump after insert or update or delete on public.profiles for each statement execute function public.bump();
create trigger bump after insert or update or delete on public.vouches for each statement execute function public.bump();
create trigger bump after insert or update or delete on public.reports for each statement execute function public.bump();
create trigger bump after insert or update or delete on public.admins for each statement execute function public.bump();

create function public.data_version() returns bigint language sql stable security definer set search_path = '' as $$
  select c.n from public.changes c;
$$;
-- Called once a photo file has finished uploading, so others see it.
create function public.photo_ready() returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.member();
  update public.changes set n = n + 1 where one = true;
end $$;

-- Vouches that count: from accounts at least a week old that have posted a rating, on ratings that aren't anonymous.
create function public.good_vouches() returns table (author uuid, voucher uuid, review uuid, spot uuid)
language sql stable security definer set search_path = '' as $$
  select r.by, v.by, r.id, m.spot from public.vouches v
    join public.profiles w on w.id = v.by and w.created_at <= now() - interval '7 days'
    join public.reviews r on r.id = v.review and not r.anon and r.by <> v.by
    join public.rooms m on m.id = r.room
  where exists (select 1 from public.reviews x where x.by = v.by);
$$;

-- Trusted: vouches from 5 different people, across 3 ratings at 3 different places, unless an admin decided.
create function public.trusted_ids() returns setof uuid language sql stable security definer set search_path = '' as $$
  with earned as (
    select g.author from public.good_vouches() g group by g.author
    having count(distinct g.voucher) >= 5 and count(distinct g.review) >= 3 and count(distinct g.spot) >= 3
  )
  select p.id from public.profiles p where coalesce(p.trust, p.id in (select e.author from earned e));
$$;

create function public.vouch(target uuid, is_on boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  if not exists (select 1 from public.reviews r where r.id = target and r.by <> me) then raise exception 'NOT_ALLOWED'; end if;
  if is_on then insert into public.vouches (review, by) values (target, me) on conflict do nothing;
  else delete from public.vouches v where v.review = target and v.by = me; end if;
end $$;

create function public.get_profile(name text) returns table (username text, avatar text, badge text, joined timestamptz, vouches bigint, mine boolean,
  trust boolean, people bigint, ratings bigint, places bigint)
language sql stable security definer set search_path = '' as $$
  select p.username, p.avatar,
    case when exists (select 1 from public.admins a where a.id = p.id) then 'admin' when p.id in (select public.trusted_ids()) then 'trusted' end,
    p.created_at,
    (select count(*) from public.vouches v join public.reviews r on r.id = v.review where r.by = p.id and not r.anon),
    coalesce(p.id = auth.uid(), false),
    case when public.is_admin() then p.trust end,
    case when p.id = auth.uid() or public.is_admin() then (select count(distinct g.voucher) from public.good_vouches() g where g.author = p.id) end,
    case when p.id = auth.uid() or public.is_admin() then (select count(distinct g.review) from public.good_vouches() g where g.author = p.id) end,
    case when p.id = auth.uid() or public.is_admin() then (select count(distinct g.spot) from public.good_vouches() g where g.author = p.id) end
  from public.profiles p where lower(p.username) = lower(name);
$$;

create function public.set_trust(name text, choice boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  update public.profiles p set trust = choice where lower(p.username) = lower(name);
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- Lists --------------------------------------------------------------------
drop function public.list_spots();
create function public.list_spots() returns table (id uuid, name text, area text, lat double precision, lng double precision, at timestamptz, mine boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.area, s.lat, s.lng, s.at, coalesce(s.by = auth.uid(), false) from public.spots s order by s.id;
$$;

-- author is empty for anonymous posts, except for admins, who need it to stop abuse.
drop function public.list_reviews();
create function public.list_reviews() returns table (
  id uuid, room uuid, at timestamptz, kind text, clean smallint, pressure smallint, cond smallint, access text, fee smallint,
  text text, soap boolean, tissue boolean, lock boolean, pwd boolean, anon boolean, mine boolean, author text, avatar text, badge text,
  vouches bigint, vouched boolean)
language sql stable security definer set search_path = '' as $$
  with t as materialized (select x as id from public.trusted_ids() x),
    v as (select w.review, count(*) as n, coalesce(bool_or(w.by = auth.uid()), false) as me from public.vouches w group by w.review)
  select r.id, r.room, r.at, r.kind, r.clean, r.pressure, r.cond, r.access, r.fee, r.text, r.soap, r.tissue, r.lock, r.pwd,
    r.anon, coalesce(r.by = auth.uid(), false),
    case when not r.anon or public.is_admin() then p.username end,
    case when not r.anon then p.avatar end,
    case when r.anon then null when a.id is not null then 'admin' when r.by in (select t.id from t) then 'trusted' end,
    coalesce(v.n, 0), coalesce(v.me, false)
  from public.reviews r left join public.profiles p on p.id = r.by left join public.admins a on a.id = r.by left join v on v.review = r.id order by r.id;
$$;

create or replace function public.list_photos() returns table (
  id uuid, room uuid, path text, at timestamptz, hidden boolean, anon boolean, mine boolean, author text, avatar text, badge text)
language sql stable security definer set search_path = '' as $$
  with t as materialized (select x as id from public.trusted_ids() x)
  select f.id, f.room, f.path, f.at, f.hidden, f.anon, coalesce(f.by = auth.uid(), false),
    case when not f.anon or public.is_admin() then p.username end,
    case when not f.anon then p.avatar end,
    case when f.anon then null when a.id is not null then 'admin' when f.by in (select t.id from t) then 'trusted' end
  from public.photos f left join public.profiles p on p.id = f.by left join public.admins a on a.id = f.by
  where (not f.hidden or f.by = auth.uid() or public.is_admin())
    and exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = f.path)
  order by f.id;
$$;

-- Saving -------------------------------------------------------------------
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

-- Two reports hide a photo. One is enough from a Trusted person or an admin.
create or replace function public.report(kind text, target uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  insert into public.reports (by, photo, review, spot, reason) values (me, case when kind = 'photo' then target end,
    case when kind = 'review' then target end, case when kind = 'spot' then target end, why) on conflict do nothing;
  if not found or kind <> 'photo' then return; end if;
  if public.is_admin() or me in (select public.trusted_ids())
    or (select count(*) from public.reports x where x.photo = target and not x.resolved) >= 2 then
    update public.photos f set hidden = true where f.id = target;
  end if;
end $$;

create or replace function public.new_photo(target_room uuid, as_anon boolean) returns table (id uuid, path text)
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); fresh uuid := gen_random_uuid();
begin
  if (select count(*) from public.photos f where f.by = me and f.at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY'; end if;
  insert into public.photos (id, room, by, path, anon) values (fresh, target_room, me, gen_random_uuid()::text, as_anon);
  return query select f.id, f.path from public.photos f where f.id = fresh;
end $$;
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/webp'] where id = 'photos';

-- Admin only: everything except the photo files and people's emails.
create function public.export_data() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  return jsonb_build_object('made', now(),
    'spots', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.spots x), 'rooms', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.rooms x),
    'reviews', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.reviews x), 'photos', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.photos x),
    'vouches', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.vouches x), 'reports', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.reports x),
    'profiles', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.profiles x), 'admins', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.admins x));
end $$;

revoke all on function public.bump(), public.data_version(), public.photo_ready(), public.good_vouches(), public.trusted_ids(), public.vouch(uuid, boolean),
  public.get_profile(text), public.set_trust(text, boolean), public.list_spots(), public.list_reviews(), public.export_data() from public, anon, authenticated;
grant execute on function public.data_version(), public.get_profile(text), public.list_spots(), public.list_reviews() to anon, authenticated;
grant execute on function public.photo_ready(), public.vouch(uuid, boolean), public.set_trust(text, boolean), public.export_data() to authenticated;

commit;
