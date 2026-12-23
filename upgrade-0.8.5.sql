-- Libang 0.8.5: nightly copies, easier restoring, and photo restore for admins.
-- Run after 0.7.2. Changes nothing that's already saved. Safe to run more than once.
create extension if not exists pg_cron;
begin;

create table if not exists public.snapshots (day date primary key default current_date, made timestamptz not null default now(), n bigint not null, data jsonb not null);
alter table public.snapshots enable row level security;
revoke all on public.snapshots from public, anon, authenticated;
alter table public.admins add column if not exists saved_at timestamptz;

create or replace function public.dump_data() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('made', now(),
    'spots', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.spots x), 'rooms', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.rooms x),
    'reviews', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.reviews x), 'photos', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.photos x),
    'vouches', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.vouches x), 'reports', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.reports x),
    'profiles', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.profiles x), 'admins', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.admins x));
$$;
create or replace function public.export_data() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  return public.dump_data();
end $$;

-- One copy a day, skipped if nothing changed. Copies older than 14 days go, except the newest one.
create or replace function public.take_snapshot() returns void language plpgsql security definer set search_path = '' as $$
declare now_n bigint := public.data_version();
begin
  if now_n is distinct from (select s.n from public.snapshots s order by s.day desc limit 1) then
    insert into public.snapshots (n, data) values (now_n, public.dump_data())
      on conflict (day) do update set made = now(), n = excluded.n, data = excluded.data;
  end if;
  delete from public.snapshots s where s.day < current_date - 14 and s.day < (select max(x.day) from public.snapshots x);
end $$;

-- Puts back what's missing from a copy. Never changes or deletes what's there now, and skips deleted accounts.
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
  insert into public.reports select x.* from jsonb_populate_recordset(null::public.reports, j -> 'reports') x
    where x.by in (select id from auth.users) and (x.photo in (select id from public.photos) or x.review in (select id from public.reviews) or x.spot in (select id from public.spots)) on conflict do nothing;
  return (select count(*) from public.spots) || ' places, ' || (select count(*) from public.rooms) || ' CRs, ' || (select count(*) from public.reviews) || ' ratings, '
    || (select count(*) from public.photos) || ' photos';
end $$;
create or replace function public.restore_day(d date) returns text language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.snapshots s where s.day = d) then raise exception 'There is no copy for that day'; end if;
  return public.restore_data((select s.data from public.snapshots s where s.day = d));
end $$;

create or replace function public.backup_status() returns table (saved_at timestamptz, copies bigint, latest timestamptz) language sql stable security definer set search_path = '' as $$
  select a.saved_at, (select count(*) from public.snapshots), (select max(s.made) from public.snapshots s) from public.admins a where a.id = auth.uid();
$$;
create or replace function public.backup_done() returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.admins a set saved_at = now() where a.id = auth.uid();
end $$;

-- Lets an admin put photo files back from a backup.
create or replace function public.can_upload_photo(file text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (select 1 from public.photos f where f.path = file and f.by = auth.uid() and f.at > now() - interval '1 hour');
$$;

create or replace function public.can_see_photo(file text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (select 1 from public.photos f where f.path = file and (not f.hidden or f.by = auth.uid()));
$$;

revoke all on function public.dump_data(), public.take_snapshot(), public.restore_data(jsonb), public.restore_day(date), public.backup_status(), public.backup_done(), public.export_data(),
  public.can_upload_photo(text) from public, anon, authenticated;
grant execute on function public.backup_status(), public.backup_done(), public.export_data(), public.can_upload_photo(text) to authenticated;
commit;

-- 2:17 every night, Philippine time.
select cron.schedule('libang-nightly', '17 18 * * *', 'select public.take_snapshot()');
select public.take_snapshot();
select count(*) as copies, max(made) as latest from public.snapshots;
