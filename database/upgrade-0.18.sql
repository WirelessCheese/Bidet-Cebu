-- Libang 0.18: does it flush, and does the sink work.
-- Run after 0.16. Keeps everything that's already saved. Safe to run more than once.
begin;

-- 5 good, 3 weak, 1 broken or none. Empty means they didn't say.
alter table public.reviews add column if not exists flush smallint;
alter table public.reviews add column if not exists sink smallint;
alter table public.reviews drop constraint if exists reviews_flush_check;
alter table public.reviews add constraint reviews_flush_check check (flush in (1, 3, 5));
alter table public.reviews drop constraint if exists reviews_sink_check;
alter table public.reviews add constraint reviews_sink_check check (sink in (1, 3, 5));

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
  insert into public.reviews as r (room, by, kind, clean, pressure, cond, access, fee, text, soap, tissue, lock, pwd, has, near, first_at, anon, flush, sink)
  values (the_room, me, rating ->> 'kind', (rating ->> 'clean')::smallint, (rating ->> 'pressure')::smallint, (rating ->> 'cond')::smallint,
    rating ->> 'access', (rating ->> 'fee')::smallint, rating ->> 'text', (rating ->> 'soap')::boolean, (rating ->> 'tissue')::boolean,
    (rating ->> 'lock')::boolean, (rating ->> 'pwd')::boolean, public.clean_has(rating -> 'has'), coalesce((rating ->> 'near')::boolean, false), now(), (rating ->> 'anon')::boolean,
    (rating ->> 'flush')::smallint, (rating ->> 'sink')::smallint)
  on conflict (room, by) do update set kind = excluded.kind, clean = excluded.clean, pressure = excluded.pressure, cond = excluded.cond,
    access = excluded.access, fee = excluded.fee, text = excluded.text, soap = excluded.soap, tissue = excluded.tissue,
    lock = excluded.lock, pwd = excluded.pwd, has = excluded.has, near = coalesce(r.near, false) or excluded.near, anon = excluded.anon, at = now(),
    flush = case when rating ? 'flush' then excluded.flush else r.flush end, sink = case when rating ? 'sink' then excluded.sink else r.sink end,
    -- A fresh id when switching to or from anonymous, so the two can't be matched up.
    id = case when r.anon = excluded.anon then r.id else gen_random_uuid() end
  returning r.id into new_id;
  -- People vouched for what it said before, so changing the scores or comment clears the vouches.
  if old.id is not null and (old.kind, old.clean, old.pressure, old.cond, old.text, old.flush, old.sink) is distinct from
    (select (r.kind, r.clean, r.pressure, r.cond, r.text, r.flush, r.sink) from public.reviews r where r.id = new_id) then
    delete from public.vouches v where v.review = new_id;
  end if;
  return the_room;
end $$;

drop function if exists public.list_reviews();
create function public.list_reviews() returns table (
  id uuid, room uuid, at timestamptz, kind text, clean smallint, pressure smallint, cond smallint, access text, fee smallint,
  text text, soap boolean, tissue boolean, lock boolean, pwd boolean, has jsonb, anon boolean, mine boolean, author text, avatar text, badge text,
  vouches bigint, vouched boolean, points bigint, flush smallint, sink smallint)
language sql stable security definer set search_path = '' as $$
  with t as materialized (select x as id from public.trusted_ids() x),
    v as (select w.review, count(*) as n, coalesce(bool_or(w.by = auth.uid()), false) as me from public.vouches w group by w.review)
  select r.id, r.room, r.at, r.kind, r.clean, r.pressure, r.cond, r.access, r.fee, r.text, r.soap, r.tissue, r.lock, r.pwd, r.has,
    r.anon, coalesce(r.by = auth.uid(), false),
    case when not r.anon or public.is_admin() then p.username end,
    case when not r.anon then p.avatar end,
    case when r.anon then null when a.id is not null then 'admin' when r.by in (select t.id from t) then 'trusted' end,
    coalesce(v.n, 0), coalesce(v.me, false), case when not r.anon and p.hide_rank is not true then coalesce(k.points, 0) end, r.flush, r.sink
  from public.reviews r left join public.profiles p on p.id = r.by left join public.admins a on a.id = r.by left join v on v.review = r.id
    left join public.rank_points() k on k.person = r.by order by r.id;
$$;

revoke all on function public.list_reviews() from public, anon, authenticated;
grant execute on function public.list_reviews() to anon, authenticated;
commit;
