-- Libang 0.9: move pins, block people, and a light word filter.
-- Run after 0.8.5. Changes nothing that's already saved. Safe to run more than once.
begin;

-- Blocking -----------------------------------------------------------------
-- Remembers a scrambled copy of the email, so deleting the account and signing up again doesn't get around it.
create table if not exists public.blocked (id uuid primary key, email_hash text, username text not null, at timestamptz not null default now());
alter table public.blocked enable row level security;
revoke all on public.blocked from public, anon, authenticated;

create or replace function public.email_hash(person uuid) returns text language sql stable security definer set search_path = '' as $$
  select encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex') from auth.users u where u.id = person and u.email <> '';
$$;
create or replace function public.is_blocked() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocked b where b.id = auth.uid() or b.email_hash = public.email_hash(auth.uid()));
$$;
create or replace function public.member() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'SIGN_IN'; end if;
  if public.is_blocked() then raise exception 'BLOCKED'; end if;
  if not exists (select 1 from public.profiles p where p.id = auth.uid()) then raise exception 'NO_USERNAME'; end if;
  return auth.uid();
end $$;

-- Removes everything someone posted. Places and CRs that others also used stay.
create or replace function public.clear_person(person uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.reviews r where r.by = person;
  delete from public.photos f where f.by = person;
  delete from public.vouches v where v.by = person;
  delete from public.reports x where x.by = person;
  delete from public.rooms m where m.by = person and not exists (select 1 from public.reviews r where r.room = m.id) and not exists (select 1 from public.photos f where f.room = m.id);
  delete from public.spots s where s.by = person and not exists (select 1 from public.rooms m where m.spot = s.id);
end $$;
drop function if exists public.block_user(text), public.unblock_user(text), public.list_bans(), public.move_spot(uuid, double precision, double precision, text);
create or replace function public.block_user(name text) returns void language plpgsql security definer set search_path = '' as $$
declare person uuid;
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  select p.id into person from public.profiles p where lower(p.username) = lower(name);
  if person is null or exists (select 1 from public.admins a where a.id = person) then raise exception 'NOT_ALLOWED'; end if;
  insert into public.blocked (id, email_hash, username) select p.id, public.email_hash(p.id), p.username from public.profiles p where p.id = person on conflict do nothing;
  perform public.clear_person(person);
end $$;
create or replace function public.unblock_user(name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  delete from public.blocked b where lower(b.username) = lower(name);
end $$;
create or replace function public.list_bans() returns table (username text, at timestamptz) language sql stable security definer set search_path = '' as $$
  select b.username, b.at from public.blocked b where public.is_admin() order by b.at desc;
$$;
create or replace function public.restore_day(d date) returns text language plpgsql security definer set search_path = '' as $$
declare done text;
begin
  if not exists (select 1 from public.snapshots s where s.day = d) then raise exception 'There is no copy for that day'; end if;
  done := public.restore_data((select s.data from public.snapshots s where s.day = d));
  perform public.clear_person(b.id) from public.blocked b;
  return done;
end $$;

-- Word filter --------------------------------------------------------------
-- Ordinary swearing is allowed. Matches in comments go to Reports. "hard" ones can't be used in names either.
create table if not exists public.words (pattern text primary key, hard boolean not null default false);
alter table public.words enable row level security;
revoke all on public.words from public, anon, authenticated;
insert into public.words values
  ('n[i1!]+gg+(er|a|ah|uh)s?', true), ('f[a4@]gg+[o0]t+s?', true), ('hitler', true), ('rap(e|es|ed|ing|ist|ists)', false), ('ch[i1]nks?', false), ('tranny|trannies', false),
  ('(kill|stab|shoot|murder) (you|u|him|her|them)', false), ('kys|kill (yourself|urself)', false),
  ('(papatayin|pinapatay|sasaksakin|babarilin) (kita|ka|ko)', false), ('(patyon|patyun|dunggabon|pusilon) (ta|ka|ko|tika|taka)', false),
  ('(kakantutin|kantutin|kantotin|jakolin) (kita|ka|ko)', false), ('(iyoton|iyuton|kayaton) (ta|ka|ko|tika|taka)', false),
  ('(send|sell(ing)?) nudes?', false), ('(fuck|bang) (her|him) (hard|so)', false), ('(looking|look) (4|for) (sex|hook ?up)', false)
on conflict do nothing;

create or replace function public.flagged(t text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.words w where t ~* ('\m(' || w.pattern || ')\M'));
$$;
create or replace function public.check_name() returns trigger language plpgsql security definer set search_path = '' as $$
declare part text := case tg_table_name when 'profiles' then 'username' when 'spots' then 'name' else 'place' end; t text := to_jsonb(new) ->> part;
begin
  if tg_op = 'UPDATE' and t is not distinct from to_jsonb(old) ->> part then return new; end if;
  if exists (select 1 from public.words w where w.hard and regexp_replace(t, '[^A-Za-z0-9@!]', '', 'g') ~* w.pattern) then raise exception 'BAD_WORD'; end if;
  return new;
end $$;
drop trigger if exists check_name on public.profiles;
drop trigger if exists check_name on public.spots;
drop trigger if exists check_name on public.rooms;
create trigger check_name before insert or update on public.profiles for each row execute function public.check_name();
create trigger check_name before insert or update on public.spots for each row execute function public.check_name();
create trigger check_name before insert or update on public.rooms for each row execute function public.check_name();

alter table public.reports alter column by drop not null;
alter table public.reports drop constraint if exists reports_reason_check;
alter table public.reports add constraint reports_reason_check check (reason in ('nude', 'gore', 'gross', 'person', 'wrong', 'closed', 'spam', 'other', 'words'));
create or replace function public.check_text() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.text is not distinct from old.text then return null; end if;
  delete from public.reports x where x.review = new.id and x.by is null;
  if public.flagged(new.text) then insert into public.reports (by, review, reason) values (null, new.id, 'words'); end if;
  return null;
end $$;
drop trigger if exists check_text on public.reviews;
create trigger check_text after insert or update on public.reviews for each row execute function public.check_text();

create or replace function public.report(kind text, target uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  if why = 'words' then raise exception 'NOT_ALLOWED'; end if;
  insert into public.reports (by, photo, review, spot, reason) values (me, case when kind = 'photo' then target end,
    case when kind = 'review' then target end, case when kind = 'spot' then target end, why) on conflict do nothing;
  if not found or kind <> 'photo' then return; end if;
  if public.is_admin() or me in (select public.trusted_ids())
    or (select count(*) from public.reports x where x.photo = target and not x.resolved) >= 2 then
    update public.photos f set hidden = true where f.id = target;
  end if;
end $$;

create or replace function public.save_profile(new_username text, new_avatar text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'SIGN_IN'; end if;
  if public.is_blocked() then raise exception 'BLOCKED'; end if;
  if lower(new_username) in ('admin', 'administrator', 'moderator', 'anonymous', 'guest', 'bidetcebu', 'bidet_cebu', 'libang') then raise exception 'USERNAME_TAKEN'; end if;
  insert into public.profiles (id, username, avatar) values (auth.uid(), new_username, new_avatar)
  on conflict (id) do update set username = excluded.username, avatar = excluded.avatar;
exception when unique_violation then raise exception 'USERNAME_TAKEN';
end $$;

-- Moving a pin -------------------------------------------------------------
-- Admins can move any pin. Whoever added it can too, but only up to 300 m at a time once someone else has posted there.
create or replace function public.move_spot(target uuid, new_lat double precision, new_lng double precision, new_area text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); s public.spots;
begin
  select * into s from public.spots x where x.id = target;
  if s.id is null or not (s."by" is not distinct from me or public.is_admin()) then raise exception 'NOT_ALLOWED'; end if;
  if not public.is_admin() and sqrt(power((new_lat - s.lat) * 111320, 2) + power((new_lng - s.lng) * 111320 * cos(radians(s.lat)), 2)) > 300
    and exists (select 1 from public.rooms m where m.spot = s.id and (m.by is distinct from me or exists (select 1 from public.reviews r where r.room = m.id and r.by <> me)
      or exists (select 1 from public.photos f where f.room = m.id and f.by <> me))) then raise exception 'TOO_FAR'; end if;
  update public.spots x set lat = new_lat, lng = new_lng, area = left(btrim(coalesce(new_area, '')), 120) where x.id = target;
end $$;

-- Reports made by the word filter don't count as a person.
create or replace function public.list_reports() returns table (kind text, target uuid, spot uuid, room uuid, people bigint, reasons text[], at timestamptz, hidden boolean)
language sql stable security definer set search_path = '' as $$
  select case when x.photo is not null then 'photo' when x.review is not null then 'review' else 'spot' end,
    coalesce(x.photo, x.review, x.spot), coalesce(m.spot, x.spot), m.id, count(x.by), array_agg(distinct x.reason), max(x.at), coalesce(bool_or(f.hidden), false)
  from public.reports x left join public.photos f on f.id = x.photo left join public.reviews r on r.id = x.review
    left join public.rooms m on m.id = coalesce(f.room, r.room)
  where not x.resolved and public.is_admin()
  group by 1, 2, 3, 4 order by 2;
$$;

revoke all on function public.email_hash(uuid), public.is_blocked(), public.clear_person(uuid), public.block_user(text), public.unblock_user(text), public.list_bans(), public.flagged(text),
  public.check_name(), public.check_text(), public.move_spot(uuid, double precision, double precision, text) from public, anon, authenticated;
grant execute on function public.block_user(text), public.unblock_user(text), public.list_bans(), public.move_spot(uuid, double precision, double precision, text) to authenticated;
commit;
