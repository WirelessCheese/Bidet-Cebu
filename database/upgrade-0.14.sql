-- Libang 0.14: ranks for rating CRs, "I'm here", and quicker hiding of bad photos.
-- Run after 0.11. Keeps everything that's already saved. Safe to run more than once.
begin;

-- near: the person was at the place. Only yes or no is kept, never where they were. first_at: when it was first rated.
alter table public.reviews add column if not exists near boolean;
alter table public.reviews add column if not exists first_at timestamptz;
-- For people who don't want their rank beside their name.
alter table public.profiles add column if not exists hide_rank boolean;
update public.reviews r set first_at = r.at where r.first_at is null;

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
  insert into public.reviews as r (room, by, kind, clean, pressure, cond, access, fee, text, soap, tissue, lock, pwd, has, near, first_at, anon)
  values (the_room, me, rating ->> 'kind', (rating ->> 'clean')::smallint, (rating ->> 'pressure')::smallint, (rating ->> 'cond')::smallint,
    rating ->> 'access', (rating ->> 'fee')::smallint, rating ->> 'text', (rating ->> 'soap')::boolean, (rating ->> 'tissue')::boolean,
    (rating ->> 'lock')::boolean, (rating ->> 'pwd')::boolean, public.clean_has(rating -> 'has'), coalesce((rating ->> 'near')::boolean, false), now(), (rating ->> 'anon')::boolean)
  on conflict (room, by) do update set kind = excluded.kind, clean = excluded.clean, pressure = excluded.pressure, cond = excluded.cond,
    access = excluded.access, fee = excluded.fee, text = excluded.text, soap = excluded.soap, tissue = excluded.tissue,
    lock = excluded.lock, pwd = excluded.pwd, has = excluded.has, near = coalesce(r.near, false) or excluded.near, anon = excluded.anon, at = now(),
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

-- For a photo taken there, added after rating.
create or replace function public.mark_near(target_room uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  update public.reviews r set near = true where r.room = target_room and r.by = me and r.near is not true;
end $$;

-- Rank points. A rating counts if it's not anonymous and the person was there or someone vouched for it.
-- Up to 3 CRs in one place, and up to 5 a day.
create or replace function public.rank_points() returns table (person uuid, points bigint) language sql stable security definer set search_path = '' as $$
  with ok as (
    select r.by, m.spot, r.id, coalesce(r.first_at, r.at) as t from public.reviews r join public.rooms m on m.id = r.room
    where not r.anon and (r.near or r.id in (select g.review from public.good_vouches() g))
  ), a as (select o.*, row_number() over (partition by o.by, o.spot order by o.t, o.id) as n from ok o),
  b as (select a.*, row_number() over (partition by a.by, (a.t at time zone 'Asia/Manila')::date order by a.t, a.id) as d from a where a.n <= 3)
  select b.by, count(*) from b where b.d <= 5 group by b.by;
$$;

create or replace function public.show_rank(choice boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  update public.profiles p set hide_rank = not choice where p.id = me;
end $$;

drop function if exists public.my_profile();
create function public.my_profile() returns table (username text, avatar text, admin boolean, points bigint, hide_rank boolean)
language sql stable security definer set search_path = '' as $$
  select p.username, p.avatar, public.is_admin(), coalesce((select k.points from public.rank_points() k where k.person = p.id), 0), coalesce(p.hide_rank, false) from public.profiles p where p.id = auth.uid();
$$;

drop function if exists public.get_profile(text);
create function public.get_profile(name text) returns table (username text, avatar text, badge text, joined timestamptz, vouches bigint, mine boolean,
  trust boolean, people bigint, ratings bigint, places bigint, points bigint)
language sql stable security definer set search_path = '' as $$
  select p.username, p.avatar,
    case when exists (select 1 from public.admins a where a.id = p.id) then 'admin' when p.id in (select public.trusted_ids()) then 'trusted' end,
    p.created_at,
    (select count(*) from public.vouches v join public.reviews r on r.id = v.review where r.by = p.id and not r.anon),
    coalesce(p.id = auth.uid(), false),
    case when public.is_admin() then p.trust end,
    case when p.id = auth.uid() or public.is_admin() then (select count(distinct g.voucher) from public.good_vouches() g where g.author = p.id) end,
    case when p.id = auth.uid() or public.is_admin() then (select count(distinct g.review) from public.good_vouches() g where g.author = p.id) end,
    case when p.id = auth.uid() or public.is_admin() then (select count(distinct g.spot) from public.good_vouches() g where g.author = p.id) end,
    case when p.id = auth.uid() or p.hide_rank is not true then coalesce((select k.points from public.rank_points() k where k.person = p.id), 0) end
  from public.profiles p where lower(p.username) = lower(name);
$$;

drop function if exists public.list_reviews();
create function public.list_reviews() returns table (
  id uuid, room uuid, at timestamptz, kind text, clean smallint, pressure smallint, cond smallint, access text, fee smallint,
  text text, soap boolean, tissue boolean, lock boolean, pwd boolean, has jsonb, anon boolean, mine boolean, author text, avatar text, badge text,
  vouches bigint, vouched boolean, points bigint)
language sql stable security definer set search_path = '' as $$
  with t as materialized (select x as id from public.trusted_ids() x),
    v as (select w.review, count(*) as n, coalesce(bool_or(w.by = auth.uid()), false) as me from public.vouches w group by w.review)
  select r.id, r.room, r.at, r.kind, r.clean, r.pressure, r.cond, r.access, r.fee, r.text, r.soap, r.tissue, r.lock, r.pwd, r.has,
    r.anon, coalesce(r.by = auth.uid(), false),
    case when not r.anon or public.is_admin() then p.username end,
    case when not r.anon then p.avatar end,
    case when r.anon then null when a.id is not null then 'admin' when r.by in (select t.id from t) then 'trusted' end,
    coalesce(v.n, 0), coalesce(v.me, false), case when not r.anon and p.hide_rank is not true then coalesce(k.points, 0) end
  from public.reviews r left join public.profiles p on p.id = r.by left join public.admins a on a.id = r.by left join v on v.review = r.id
    left join public.rank_points() k on k.person = r.by order by r.id;
$$;

alter table public.reports drop constraint if exists reports_reason_check;
alter table public.reports add constraint reports_reason_check check (reason in ('nude', 'gore', 'poop', 'gross', 'person', 'wrong', 'closed', 'spam', 'other', 'words'));
create or replace function public.report(kind text, target uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  if why = 'words' then raise exception 'NOT_ALLOWED'; end if;
  insert into public.reports (by, photo, review, spot, reason) values (me, case when kind = 'photo' then target end,
    case when kind = 'review' then target end, case when kind = 'spot' then target end, why) on conflict do nothing;
  if not found or kind <> 'photo' then return; end if;
  -- Nudity, blood and poop hide a photo after one report, unless an admin has already looked at it and kept it.
  if public.is_admin() or me in (select public.trusted_ids())
    or (why in ('nude', 'gore', 'poop') and not exists (select 1 from public.reports x where x.photo = target and x.resolved))
    or (select count(*) from public.reports x where x.photo = target and not x.resolved) >= 2 then
    update public.photos f set hidden = true where f.id = target;
  end if;
end $$;

revoke all on function public.mark_near(uuid), public.show_rank(boolean), public.rank_points(), public.my_profile(), public.get_profile(text), public.list_reviews() from public, anon, authenticated;
grant execute on function public.get_profile(text), public.list_reviews() to anon, authenticated;
grant execute on function public.my_profile(), public.mark_near(uuid), public.show_rank(boolean) to authenticated;
commit;
