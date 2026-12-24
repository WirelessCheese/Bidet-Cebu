-- Libang 0.11: "What does it have?" with hand sanitizer and napkin dispenser, and a way to tell "not seen" from "skipped".
-- Run after 0.9. Keeps everything that's already saved. Safe to run more than once.
begin;

-- For example {"soap": true, "tissue": false}. Empty means the person skipped the question.
alter table public.reviews add column if not exists has jsonb;

create or replace function public.clean_has(j jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(j) = 'object' then
    (select jsonb_object_agg(x.key, x.value) from (select e.key, e.value from jsonb_each(case when jsonb_typeof(j) = 'object' then j else '{}' end) e
      where e.key ~ '^[a-z]{2,16}$' and jsonb_typeof(e.value) = 'boolean' order by e.key limit 20) x) end;
$$;

-- Ratings from before this version, old copies, and phones that haven't updated yet only have the four old ticks.
create or replace function public.fill_has() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.has is null and (new.soap or new.tissue or new.lock or new.pwd) then
    new.has := jsonb_build_object('soap', new.soap, 'tissue', new.tissue, 'lock', new.lock, 'pwd', new.pwd);
  end if;
  return new;
end $$;
drop trigger if exists fill_has on public.reviews;
create trigger fill_has before insert or update on public.reviews for each row execute function public.fill_has();
update public.reviews r set has = null where r.has is null and (r.soap or r.tissue or r.lock or r.pwd);

drop function if exists public.list_reviews();
create function public.list_reviews() returns table (
  id uuid, room uuid, at timestamptz, kind text, clean smallint, pressure smallint, cond smallint, access text, fee smallint,
  text text, soap boolean, tissue boolean, lock boolean, pwd boolean, has jsonb, anon boolean, mine boolean, author text, avatar text, badge text,
  vouches bigint, vouched boolean)
language sql stable security definer set search_path = '' as $$
  with t as materialized (select x as id from public.trusted_ids() x),
    v as (select w.review, count(*) as n, coalesce(bool_or(w.by = auth.uid()), false) as me from public.vouches w group by w.review)
  select r.id, r.room, r.at, r.kind, r.clean, r.pressure, r.cond, r.access, r.fee, r.text, r.soap, r.tissue, r.lock, r.pwd, r.has,
    r.anon, coalesce(r.by = auth.uid(), false),
    case when not r.anon or public.is_admin() then p.username end,
    case when not r.anon then p.avatar end,
    case when r.anon then null when a.id is not null then 'admin' when r.by in (select t.id from t) then 'trusted' end,
    coalesce(v.n, 0), coalesce(v.me, false)
  from public.reviews r left join public.profiles p on p.id = r.by left join public.admins a on a.id = r.by left join v on v.review = r.id order by r.id;
$$;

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
  insert into public.reviews as r (room, by, kind, clean, pressure, cond, access, fee, text, soap, tissue, lock, pwd, has, anon)
  values (the_room, me, rating ->> 'kind', (rating ->> 'clean')::smallint, (rating ->> 'pressure')::smallint, (rating ->> 'cond')::smallint,
    rating ->> 'access', (rating ->> 'fee')::smallint, rating ->> 'text', (rating ->> 'soap')::boolean, (rating ->> 'tissue')::boolean,
    (rating ->> 'lock')::boolean, (rating ->> 'pwd')::boolean, public.clean_has(rating -> 'has'), (rating ->> 'anon')::boolean)
  on conflict (room, by) do update set kind = excluded.kind, clean = excluded.clean, pressure = excluded.pressure, cond = excluded.cond,
    access = excluded.access, fee = excluded.fee, text = excluded.text, soap = excluded.soap, tissue = excluded.tissue,
    lock = excluded.lock, pwd = excluded.pwd, has = excluded.has, anon = excluded.anon, at = now(),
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

revoke all on function public.clean_has(jsonb), public.fill_has(), public.list_reviews() from public, anon, authenticated;
grant execute on function public.list_reviews() to anon, authenticated;
commit;
