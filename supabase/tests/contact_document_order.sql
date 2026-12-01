begin;

select plan(1);

-- All fixture changes are rolled back, including temporary removal of existing rows.
do $test$
declare
  admin_id constant uuid := 'e1111111-1111-4111-8111-111111111111';
  editor_id constant uuid := 'e2222222-2222-4222-8222-222222222222';
  first_id constant uuid := 'e3333333-3333-4333-8333-333333333333';
  second_id constant uuid := 'e4444444-4444-4444-8444-444444444444';
  other_id constant uuid := 'e5555555-5555-4555-8555-555555555555';
  snapshot jsonb;
begin
  delete from public.contact_documents;
  insert into auth.users (id) values (admin_id), (editor_id);
  insert into public.profiles (id, role) values (admin_id, 'admin'), (editor_id, 'editor');
  insert into public.contact_documents (id, title, storage_path, position, category) values
    (first_id, 'Pierwszy', 'documents/e3333333-3333-4333-8333-333333333333.pdf', 0, 'trips'),
    (other_id, 'Inna grupa', 'documents/e5555555-5555-4555-8555-555555555555.pdf', 1, null),
    (second_id, 'Drugi', 'documents/e4444444-4444-4444-8444-444444444444.pdf', 2, 'trips');
  snapshot := jsonb_build_array(jsonb_build_object('id', first_id, 'position', 0), jsonb_build_object('id', second_id, 'position', 2));

  execute 'set local role anon';
  begin
    perform public.reorder_contact_documents('trips', snapshot, array[second_id, first_id]);
    raise exception 'anon must not reorder documents';
  exception when insufficient_privilege then null; end;
  execute 'set local role none';
  perform set_config('request.jwt.claim.sub', editor_id::text, true);
  execute 'set local role authenticated';
  begin
    perform public.reorder_contact_documents('trips', snapshot, array[second_id, first_id]);
    raise exception 'editor must not reorder documents';
  exception when insufficient_privilege then null; end;
  execute 'set local role none';
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  execute 'set local role authenticated';
  perform public.reorder_contact_documents('trips', snapshot, array[second_id, first_id]);
  if (select position from public.contact_documents where id = first_id) <> 2
     or (select position from public.contact_documents where id = second_id) <> 0
     or (select position from public.contact_documents where id = other_id) <> 1 then
    raise exception 'reordering must preserve the slots and other groups';
  end if;
  begin
    perform public.reorder_contact_documents('trips', snapshot, array[first_id, second_id]);
    raise exception 'stale snapshot must fail';
  exception when serialization_failure then null; end;
  snapshot := jsonb_build_array(jsonb_build_object('id', second_id, 'position', 0), jsonb_build_object('id', first_id, 'position', 2));
  begin
    perform public.reorder_contact_documents('trips', snapshot, array[first_id, first_id]);
    raise exception 'duplicate ids must fail';
  exception when serialization_failure then null; end;
  begin
    perform public.reorder_contact_documents('trips', snapshot, array[other_id, first_id]);
    raise exception 'cross-category ids must fail';
  exception when serialization_failure then null; end;
  if (select position from public.contact_documents where id = first_id) <> 2
     or (select position from public.contact_documents where id = second_id) <> 0
     or (select position from public.contact_documents where id = other_id) <> 1 then
    raise exception 'failed reorders must leave all positions unchanged';
  end if;
  perform public.reorder_contact_documents(null, jsonb_build_array(jsonb_build_object('id', other_id, 'position', 1)), array[other_id]);
end;
$test$;

set local role none;
select pass('Contact document ordering enforces permissions, snapshots and group boundaries');
select * from finish();

rollback;
