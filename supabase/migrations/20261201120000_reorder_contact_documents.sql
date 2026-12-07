alter table public.contact_documents drop constraint contact_documents_position_key;
alter table public.contact_documents add constraint contact_documents_position_key unique (position) deferrable initially immediate;

create function public.reorder_contact_documents(p_category text, p_snapshot jsonb, p_order uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  current_snapshot jsonb;
  current_ids uuid[];
  requested_ids uuid[];
begin
  if not public.is_cms_admin() then
    raise insufficient_privilege using message = 'Brak uprawnień do dokumentów.';
  end if;
  -- Serialize against inserts, deletes, category edits and other reorders.
  lock table public.contact_documents in share row exclusive mode;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'position', position) order by position), '[]'::jsonb),
         coalesce(array_agg(id order by id), array[]::uuid[])
    into current_snapshot, current_ids
    from public.contact_documents where category is not distinct from p_category;
  select coalesce(array_agg(id order by id), array[]::uuid[]) into requested_ids from unnest(p_order) as id;
  if p_snapshot is distinct from current_snapshot or p_order is null or requested_ids is distinct from current_ids then
    raise exception 'Lista dokumentów zmieniła się. Odśwież ją i spróbuj ponownie.' using errcode = '40001';
  end if;
  set constraints public.contact_documents_position_key deferred;
  update public.contact_documents d set position = slots.position
  from (select (value->>'position')::integer as position, ordinality
        from jsonb_array_elements(p_snapshot) with ordinality) slots
  join unnest(p_order) with ordinality ordered(id, ordinality) using (ordinality)
  where d.id = ordered.id;
  set constraints public.contact_documents_position_key immediate;
end;
$$;
revoke all on function public.reorder_contact_documents(text, jsonb, uuid[]) from public, anon;
grant execute on function public.reorder_contact_documents(text, jsonb, uuid[]) to authenticated;
