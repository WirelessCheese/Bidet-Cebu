-- Bidet Cebu database. Paste all of this into Supabase > SQL Editor and press Run, once.

create table public.spots (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  note text not null default '' check (char_length(note) <= 140),
  lat double precision not null check (lat between 9.4 and 11.4),
  lng double precision not null check (lng between 123.2 and 124.2),
  by uuid not null default auth.uid() references auth.users (id),
  at timestamptz not null default now()
);

create table public.reviews (
  spot uuid not null references public.spots (id) on delete cascade,
  by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null check (kind in ('spray', 'built', 'tabo', 'none')),
  clean smallint not null check (clean between 1 and 5),
  pressure smallint check (pressure between 1 and 5),
  cond smallint check (cond between 1 and 5),
  access text not null default 'free' check (access in ('free', 'customer', 'paid')),
  fee smallint check (fee between 0 and 999),
  room text not null default '' check (room in ('', 'Men', 'Women', 'All-gender', 'PWD')),
  text text not null default '' check (char_length(text) <= 400),
  soap boolean not null default false,
  tissue boolean not null default false,
  lock boolean not null default false,
  pwd boolean not null default false,
  primary key (spot, by)  -- one rating per person per place
);

-- The server sets the time, so nobody can fake it.
create function public.stamp() returns trigger language plpgsql set search_path = '' as $$
begin
  new.at := now();
  return new;
end $$;
create trigger spots_stamp before insert or update on public.spots for each row execute function public.stamp();
create trigger reviews_stamp before insert or update on public.reviews for each row execute function public.stamp();

-- Everyone can read. People can only add, change or delete their own entries.
alter table public.spots enable row level security;
alter table public.reviews enable row level security;
revoke all on public.spots, public.reviews from anon, authenticated;
grant select on public.spots, public.reviews to anon, authenticated;
grant insert, update, delete on public.spots, public.reviews to authenticated;

create policy "read spots" on public.spots for select to anon, authenticated using (true);
create policy "add own spot" on public.spots for insert to authenticated with check (by = (select auth.uid()));
create policy "edit own spot" on public.spots for update to authenticated using (by = (select auth.uid())) with check (by = (select auth.uid()));
-- A place that someone else has rated can no longer be deleted by whoever added it.
create policy "delete own unshared spot" on public.spots for delete to authenticated using (
  by = (select auth.uid())
  and not exists (select 1 from public.reviews r where r.spot = spots.id and r.by <> (select auth.uid()))
);

create policy "read reviews" on public.reviews for select to anon, authenticated using (true);
create policy "add own review" on public.reviews for insert to authenticated with check (by = (select auth.uid()));
create policy "edit own review" on public.reviews for update to authenticated using (by = (select auth.uid())) with check (by = (select auth.uid()));
create policy "delete own review" on public.reviews for delete to authenticated using (by = (select auth.uid()));
