-- Libang 0.25: private men's and unisex CRs can have urinals too. Run once in Supabase, SQL Editor. Safe to run twice.
begin;

-- Urinals used to be allowed only on shared CRs.
do $$
declare c text; f text;
begin
  for c in select x.conname from pg_constraint x where x.conrelid = 'public.rooms'::regclass and x.contype = 'c' and pg_get_constraintdef(x.oid) like '%urinals%' loop
    execute format('alter table public.rooms drop constraint %I', c);
  end loop;
  f := pg_get_functiondef('public.save_rating(jsonb, jsonb, jsonb)'::regprocedure);
  execute replace(f, 'm.urinals is null and m.layout = ''shared'' and', 'm.urinals is null and');
  f := pg_get_functiondef('public.merge_rooms(uuid, uuid)'::regprocedure);
  execute replace(f, 'then s.urinals end', 'then coalesce(t.urinals, s.urinals) end');
end $$;

create or replace function public.edit_room(target uuid, new_place text, new_type text, new_layout text default null, new_urinals boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  update public.rooms m set place = btrim(new_place), type = new_type, layout = coalesce(new_layout, m.layout),
    urinals = case when new_type in ('Men', 'All-gender') then case when new_layout is null then m.urinals else new_urinals end end
    where m.id = target and (m.by = me or public.is_admin());
  if not found then raise exception 'NOT_ALLOWED'; end if;
exception when unique_violation then raise exception 'SAME_CR';
end $$;
commit;
