-- Bidet Cebu 0.5: accounts, usernames, anonymous ratings and admin.
-- Paste all of this into Supabase > SQL Editor and press Run, once. Your pins are kept.
begin;

-- Who people are inside the app. Nobody can read this table directly.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  avatar text not null default 'initial-0' check (avatar ~ '^(initial|drop|tabo|duck|roll|plunger)-[0-5]$'),
  created_at timestamptz not null default now()
);
create unique index profiles_username on public.profiles (lower(username));

-- Admins can only be added here in Supabase, never from the website.
create table public.admins (id uuid primary key references auth.users (id) on delete cascade);

alter table public.reviews add column id uuid not null default gen_random_uuid() unique;
alter table public.reviews add column anon boolean not null default false;

-- If someone deletes their account, their ratings go but the places they added stay.
alter table public.spots alter column by drop not null;
alter table public.spots drop constraint spots_by_fkey;
alter table public.spots add constraint spots_by_fkey foreign key (by) references auth.users (id) on delete set null;

-- Close the tables. From now on the site can only use the functions below,
-- so the author of an anonymous rating is never sent to anyone else.
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
drop policy "read spots" on public.spots;
drop policy "add own spot" on public.spots;
drop policy "edit own spot" on public.spots;
drop policy "delete own unshared spot" on public.spots;
drop policy "read reviews" on public.reviews;
drop policy "add own review" on public.reviews;
drop policy "edit own review" on public.reviews;
drop policy "delete own review" on public.reviews;
revoke all on public.spots, public.reviews, public.profiles, public.admins from public, anon, authenticated;

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.id = auth.uid());
$$;

-- The signed-in person, or an error if they have no account or username yet.
create function public.member() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'SIGN_IN'; end if;
  if not exists (select 1 from public.profiles p where p.id = auth.uid()) then raise exception 'NO_USERNAME'; end if;
  return auth.uid();
end $$;

create function public.my_profile() returns table (username text, avatar text, admin boolean)
language sql stable security definer set search_path = '' as $$
  select p.username, p.avatar, public.is_admin() from public.profiles p where p.id = auth.uid();
$$;

create function public.save_profile(new_username text, new_avatar text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'SIGN_IN'; end if;
  if lower(new_username) in ('admin', 'administrator', 'moderator', 'anonymous', 'guest', 'bidetcebu', 'bidet_cebu') then raise exception 'USERNAME_TAKEN'; end if;
  insert into public.profiles (id, username, avatar) values (auth.uid(), new_username, new_avatar)
  on conflict (id) do update set username = excluded.username, avatar = excluded.avatar;
exception when unique_violation then raise exception 'USERNAME_TAKEN';
end $$;

create function public.list_spots() returns table (id uuid, name text, note text, lat double precision, lng double precision, at timestamptz, mine boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.note, s.lat, s.lng, s.at, coalesce(s.by = auth.uid(), false) from public.spots s order by s.id;
$$;

-- author is empty for anonymous ratings, except for admins, who need it to stop abuse.
create function public.list_reviews() returns table (
  id uuid, spot uuid, at timestamptz, kind text, clean smallint, pressure smallint, cond smallint, access text, fee smallint,
  room text, text text, soap boolean, tissue boolean, lock boolean, pwd boolean, anon boolean, mine boolean, author text, avatar text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.spot, r.at, r.kind, r.clean, r.pressure, r.cond, r.access, r.fee, r.room, r.text, r.soap, r.tissue, r.lock, r.pwd,
    r.anon, coalesce(r.by = auth.uid(), false),
    case when not r.anon or public.is_admin() then p.username end,
    case when not r.anon then p.avatar end
  from public.reviews r left join public.profiles p on p.id = r.by order by r.id;
$$;

-- Saves a rating and, when spot_data is given, the new place with it. Both save or neither does.
create function public.save_rating(rating jsonb, spot_data jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  if spot_data is not null then
    if (select count(*) from public.spots s where s.by = me and s.at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY'; end if;
    insert into public.spots (id, name, note, lat, lng, by) values ((spot_data ->> 'id')::uuid, spot_data ->> 'name', coalesce(spot_data ->> 'note', ''),
      (spot_data ->> 'lat')::double precision, (spot_data ->> 'lng')::double precision, me);
  end if;
  insert into public.reviews as r (spot, by, kind, clean, pressure, cond, access, fee, room, text, soap, tissue, lock, pwd, anon)
  values ((rating ->> 'spot')::uuid, me, rating ->> 'kind', (rating ->> 'clean')::smallint, (rating ->> 'pressure')::smallint, (rating ->> 'cond')::smallint,
    rating ->> 'access', (rating ->> 'fee')::smallint, rating ->> 'room', rating ->> 'text', (rating ->> 'soap')::boolean, (rating ->> 'tissue')::boolean,
    (rating ->> 'lock')::boolean, (rating ->> 'pwd')::boolean, (rating ->> 'anon')::boolean)
  on conflict (spot, by) do update set kind = excluded.kind, clean = excluded.clean, pressure = excluded.pressure, cond = excluded.cond,
    access = excluded.access, fee = excluded.fee, room = excluded.room, text = excluded.text, soap = excluded.soap, tissue = excluded.tissue,
    lock = excluded.lock, pwd = excluded.pwd, anon = excluded.anon,
    -- A fresh id when switching to or from anonymous, so the two can't be matched up.
    id = case when r.anon = excluded.anon then r.id else gen_random_uuid() end;
end $$;

-- You can delete a place you added until someone else rates it. Admins can delete any place.
create function public.delete_spot(target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  delete from public.spots s where s.id = target and (public.is_admin() or (s.by = me
    and not exists (select 1 from public.reviews r where r.spot = s.id and r.by <> me)));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

create function public.delete_review(target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  delete from public.reviews r where r.id = target and (public.is_admin() or r.by = me);
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'SIGN_IN'; end if;
  delete from auth.users u where u.id = auth.uid();
end $$;

revoke all on function public.is_admin(), public.member(), public.my_profile(), public.save_profile(text, text), public.list_spots(), public.list_reviews(),
  public.save_rating(jsonb, jsonb), public.delete_spot(uuid), public.delete_review(uuid), public.delete_account() from public, anon, authenticated;
grant execute on function public.list_spots(), public.list_reviews() to anon, authenticated;
grant execute on function public.my_profile(), public.save_profile(text, text), public.save_rating(jsonb, jsonb),
  public.delete_spot(uuid), public.delete_review(uuid), public.delete_account() to authenticated;

commit;
