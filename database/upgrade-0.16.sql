-- Libang 0.16: anyone who's at a place can fix its opening hours.
-- Run after 0.15. Safe to run more than once.
begin;
drop function if exists public.set_hours(uuid, int, int);
create or replace function public.set_hours(target uuid, new_opens int, new_closes int, is_near boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  update public.spots s set opens = new_opens, closes = new_closes
    where s.id = target and (s.opens is null or s.by = me or public.is_admin() or me in (select public.trusted_ids())
      -- Someone who's there can correct the hours, but not clear them.
      or (is_near and new_opens is not null));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;
revoke all on function public.set_hours(uuid, int, int, boolean) from public, anon, authenticated;
grant execute on function public.set_hours(uuid, int, int, boolean) to authenticated;
commit;
