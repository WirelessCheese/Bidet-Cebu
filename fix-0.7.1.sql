-- Libang 0.7.1: Supabase needs a "where" on every update. Safe to run more than once.
create or replace function public.bump() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.changes set n = n + 1 where one = true;
  return null;
end $$;

create or replace function public.photo_ready() returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.member();
  update public.changes set n = n + 1 where one = true;
end $$;
