-- Libang 0.19: Top raters. Run once in Supabase, SQL Editor. Safe to run twice.
begin;

-- The ratings that count toward ranks, and when they were first made. Same rules as before, now shared by ranks and Top raters.
create or replace function public.counted_ratings() returns table (person uuid, t timestamptz) language sql stable security definer set search_path = '' as $$
  with ok as (
    select r.by, m.spot, r.id, coalesce(r.first_at, r.at) as t from public.reviews r join public.rooms m on m.id = r.room
    where not r.anon and (r.near or r.id in (select g.review from public.good_vouches() g))
  ), a as (select o.*, row_number() over (partition by o.by, o.spot order by o.t, o.id) as n from ok o),
  b as (select a.*, row_number() over (partition by a.by, (a.t at time zone 'Asia/Manila')::date order by a.t, a.id) as d from a where a.n <= 3)
  select b.by, b.t from b where b.d <= 5;
$$;

create or replace function public.rank_points() returns table (person uuid, points bigint) language sql stable security definer set search_path = '' as $$
  select c.person, count(*) from public.counted_ratings() c group by c.person;
$$;

-- The top 10, plus the person asking if they're further down. People who hide their rank aren't on it.
create or replace function public.top_raters(this_month boolean) returns table (place bigint, username text, avatar text, points bigint, total bigint, mine boolean)
language sql stable security definer set search_path = '' as $$
  with c as materialized (select * from public.counted_ratings()),
  n as (
    select c.person, count(*) as total,
      count(*) filter (where not this_month or date_trunc('month', c.t at time zone 'Asia/Manila') = date_trunc('month', now() at time zone 'Asia/Manila')) as points,
      max(c.t) as last from c group by c.person
  ), p as (
    select rank() over (order by n.points desc) as place, row_number() over (order by n.points desc, n.last, n.person) as line, q.username, q.avatar, n.points, n.total, q.id = auth.uid() as mine
    from n join public.profiles q on q.id = n.person where n.points > 0 and q.hide_rank is not true
  )
  select p.place, p.username, p.avatar, p.points, p.total, p.mine from p where auth.uid() is not null and (p.line <= 10 or p.mine) order by p.line;
$$;

revoke all on function public.counted_ratings(), public.rank_points(), public.top_raters(boolean) from public, anon, authenticated;
grant execute on function public.top_raters(boolean) to authenticated;
commit;
