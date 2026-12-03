-- Structured accommodation remains inside the offer, with image IDs scoped to that offer.
create function public.vhs_valid_accommodation_houses(s jsonb, publication boolean) returns boolean
language plpgsql immutable set search_path = '' as $$
declare h jsonb; x jsonb; photo jsonb; ids text[] := array[]::text[]; photos text[] := array[]::text[]; fees text[] := array[]::text[]; valid_uuid constant text := '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$';
begin
  if not public.has_only_json_keys(s,array['enabled','description','houses','surcharges']) or not (s ? 'houses') or not (s ? 'surcharges') or jsonb_typeof(s -> 'houses') <> 'array' or jsonb_typeof(s -> 'surcharges') <> 'array' then return false; end if;
  if publication and jsonb_array_length(s -> 'houses') = 0 and not public.vhs_section_text(s,'description',5000,true) then return false; end if;
  for h in select value from jsonb_array_elements(s -> 'houses') loop
    if not coalesce(public.has_only_json_keys(h,array['id','name','description','imageIds']) and (h ->> 'id') ~ valid_uuid and public.vhs_section_text(h,'name',120,publication) and public.vhs_section_text(h,'description',5000,publication) and jsonb_typeof(h -> 'imageIds') = 'array', false) or h ->> 'id' = any(ids) then return false; end if;
    if publication and jsonb_array_length(h -> 'imageIds') = 0 then return false; end if;
    ids := array_append(ids,h ->> 'id');
    for photo in select value from jsonb_array_elements(h -> 'imageIds') loop
      if jsonb_typeof(photo) <> 'string' or not coalesce((photo #>> '{}') ~ valid_uuid,false) or photo #>> '{}' = any(photos) then return false; end if;
      photos := array_append(photos,photo #>> '{}');
    end loop;
  end loop;
  for x in select value from jsonb_array_elements(s -> 'surcharges') loop
    if not coalesce(public.has_only_json_keys(x,array['id','houseId','description','condition']) and (x ->> 'id') ~ valid_uuid and (x ->> 'houseId') = any(ids) and public.vhs_section_text(x,'description',5000,publication) and public.vhs_section_text(x,'condition',5000,publication),false) or x ->> 'id' = any(fees) then return false; end if;
    fees := array_append(fees,x ->> 'id');
  end loop;
  return true;
exception when others then return false;
end;
$$;

create or replace function public.is_valid_offer_sections(v jsonb, kind public.offer_kind, publication boolean default true)
returns boolean language plpgsql stable set search_path = '' as $$
declare k text; s jsonb; c jsonb; r jsonb; j jsonb; cards jsonb; complete boolean; counter integer; field text; seen text[]; modes jsonb; organized boolean;
begin
  if jsonb_typeof(v) <> 'object' then return false; end if;
  if v ? 'schemaVersion' then
    if v -> 'schemaVersion' <> '2'::jsonb then return false; end if;
  elsif v ?| array['resort','training','transport','insurance','priceNote','showRentalLink'] or (v -> 'accommodation') ? 'enabled' then
    return false;
  end if;
  if v ? 'showRentalLink' and jsonb_typeof(v -> 'showRentalLink') <> 'boolean' then return false; end if;
  if v ? 'priceNote' and not public.vhs_section_text(v,'priceNote',5000) then return false; end if;
  if kind = 'day_camp' and v ? 'schemaVersion' then
    seen := array[]::text[];
    for c in select value from jsonb_array_elements(v -> 'terms') loop
      if not coalesce((c ->> 'id') ~ '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$',false) or (c ->> 'id') = any(seen) then return false; end if;
      seen := array_append(seen,c ->> 'id');
    end loop;
  end if;
  foreach k in array array['accommodation','resort','training','transport','insurance'] loop
    if not (v ? k) then continue; end if;
    s := v -> k;
    if jsonb_typeof(s) <> 'object' then return false; end if;
    if k = 'accommodation' and not (s ? 'enabled') then complete := publication;
    else
      if jsonb_typeof(s -> 'enabled') <> 'boolean' or not (s ? 'enabled') then return false; end if;
      complete := publication and (s ->> 'enabled')::boolean;
    end if;
    if not public.vhs_section_text(s,'description',5000,complete and not (k = 'accommodation' and jsonb_typeof(s -> 'houses') = 'array' and jsonb_array_length(s -> 'houses') > 0)) then return false; end if;
    if k = 'accommodation' then
      if s ? 'houses' then
        if not public.vhs_valid_accommodation_houses(s,complete) then return false; end if;
      elsif not public.has_only_json_keys(s,array['enabled','description']) then return false; end if;
    elsif k = 'resort' then
      if not coalesce(public.has_only_json_keys(s,array['enabled','name','description','mapUrl'])
        and public.vhs_section_text(s,'name',120,complete) and public.vhs_section_url(s -> 'mapUrl'),false) then return false; end if;
    elsif k in ('training','insurance') then
      if k = 'training' then
        if not public.has_only_json_keys(s,array['enabled','description','items']) then return false; end if;
        cards := s -> 'items'; counter := 12;
      else
        if not coalesce(public.has_only_json_keys(s,array['enabled','description','provider','informationUrl','packages','extensions'])
          and public.vhs_section_text(s,'provider',120) and public.vhs_section_url(s -> 'informationUrl'),false) then return false; end if;
        cards := s -> 'packages'; counter := 6;
      end if;
      if jsonb_typeof(cards) <> 'array' or cards is null or jsonb_array_length(cards) > counter or (complete and k = 'insurance' and jsonb_array_length(cards) < 1) then return false; end if;
      seen := array[]::text[];
      for c in select value from jsonb_array_elements(cards) loop
        if not coalesce((c ->> 'id') ~ '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$'
          and public.vhs_section_text(c,'title',120,complete) and public.vhs_section_text(c,'description',5000,complete)
          and public.vhs_extra_price(c -> 'price',complete),false) or c ->> 'id' = any(seen) then return false; end if;
        seen := array_append(seen,c ->> 'id');
        if k = 'training' then
          if not coalesce(public.has_only_json_keys(c,array['id','title','description','price','level','scope'])
            and public.vhs_section_text(c,'level',120) and public.vhs_section_text(c,'scope',5000),false) then return false; end if;
        else
          if not public.has_only_json_keys(c,array['id','title','description','price','risks']) or jsonb_typeof(c -> 'risks') <> 'array' or not (c ? 'risks') then return false; end if;
          if jsonb_array_length(c -> 'risks') > 12 then return false; end if;
          if (select count(*) <> count(distinct value ->> 'id') from jsonb_array_elements(c -> 'risks')) then return false; end if;
          for r in select value from jsonb_array_elements(c -> 'risks') loop
            if not coalesce(public.has_only_json_keys(r,array['id','label','value'])
              and (r ->> 'id') ~ '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$'
              and public.vhs_section_text(r,'label',120) and public.vhs_section_text(r,'value',240)
              and (not complete or (length(public.vhs_js_trim(r ->> 'label')) = 0 and length(public.vhs_js_trim(r ->> 'value')) = 0)
                or (length(public.vhs_js_trim(r ->> 'label')) > 0 and length(public.vhs_js_trim(r ->> 'value')) > 0)),false) then return false; end if;
          end loop;
        end if;
      end loop;
      if k = 'insurance' then
        if jsonb_typeof(s -> 'extensions') <> 'array' or not (s ? 'extensions') or jsonb_array_length(s -> 'extensions') > 12 then return false; end if;
        if (select count(*) <> count(distinct value ->> 'id') from jsonb_array_elements(s -> 'extensions')) then return false; end if;
        for c in select value from jsonb_array_elements(s -> 'extensions') loop
          if not coalesce(public.has_only_json_keys(c,array['id','title','description','price'])
            and (c ->> 'id') ~ '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$'
            and public.vhs_section_text(c,'title',120,complete) and public.vhs_section_text(c,'description',5000)
            and public.vhs_extra_price(c -> 'price',complete),false) then return false; end if;
        end loop;
      end if;
    elsif k = 'transport' then
      if not coalesce(public.has_only_json_keys(s,array['enabled','description','type','types','customType','journeys'])
        and jsonb_typeof(s -> 'journeys') = 'array',false) then return false; end if;
      if (s ? 'type') = (s ? 'types') then return false; end if;

      if s ? 'types' then
        modes := s -> 'types';
        if jsonb_typeof(modes) <> 'array' then return false; end if;
        if (complete and jsonb_array_length(modes) = 0)
          or exists (
            select 1 from jsonb_array_elements(modes) as mode(value)
            where jsonb_typeof(value) <> 'string'
              or value #>> '{}' not in ('coach','plane','train','own','other','vhs_bus')
          )
          or (select count(*) <> count(distinct value) from jsonb_array_elements(modes) as mode(value))
        then return false; end if;
      else
        if not coalesce(s ->> 'type' in ('coach','plane','train','own','other'),false) then return false; end if;
        modes := jsonb_build_array(s -> 'type');
      end if;

      if (s ? 'customType' or (complete and modes ? 'other'))
        and not public.vhs_section_text(s,'customType',120,complete and modes ? 'other')
      then return false; end if;

      organized := (modes - 'own') <> '[]'::jsonb;
      cards := s -> 'journeys';
      if jsonb_array_length(cards) > 2 then return false; end if;
      if complete and organized then
        if jsonb_array_length(cards) <> (case when kind = 'trip' then 1 else jsonb_array_length(v -> 'terms') end) then return false; end if;
        if kind = 'day_camp' and exists (select 1 from jsonb_array_elements(v -> 'terms') t
          where (select count(*) from jsonb_array_elements(cards) x where x ->> 'termId' = t ->> 'id') <> 1) then return false; end if;
      end if;
      for j in select value from jsonb_array_elements(cards) loop
        if not public.has_only_json_keys(j,array['termId','departureDate','departureTime','departurePlace','returnDate','returnTime','returnPlace','note']) then return false; end if;
        if j ? 'termId' and not coalesce(j ->> 'termId' ~ '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$',false) then return false; end if;
        foreach field in array array['departureDate','returnDate'] loop
          if not public.vhs_section_text(j,field,10) then return false; end if;
          if complete and organized and not public.is_valid_json_iso_date(j -> field) then return false; end if;
        end loop;
        foreach field in array array['departureTime','returnTime'] loop
          if not public.vhs_section_text(j,field,5) then return false; end if;
          if complete and organized and j ->> field <> '' and not (j ->> field ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then return false; end if;
        end loop;
        if not public.vhs_section_text(j,'departurePlace',120,complete and organized) or not public.vhs_section_text(j,'returnPlace',120,complete and organized) or not public.vhs_section_text(j,'note',5000) then return false; end if;
        if complete and organized and (j ->> 'returnDate' < j ->> 'departureDate' or (j ->> 'returnDate' = j ->> 'departureDate' and j ->> 'departureTime' <> '' and j ->> 'returnTime' <> '' and j ->> 'returnTime' < j ->> 'departureTime')) then return false; end if;
      end loop;
    end if;
  end loop;
  return true;
exception when others then return false;
end;
$$;

create or replace function public.vhs_content_base(v jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare result jsonb := v - array['schemaVersion','resort','training','transport','insurance','priceNote','showRentalLink','highlightIcons'];
begin
  if v ? 'accommodation' then
    if v #>> '{accommodation,enabled}' = 'false' then result := result - 'accommodation';
    else result := jsonb_set(result,'{accommodation}',case when jsonb_typeof(v #> '{accommodation,houses}') = 'array' and jsonb_array_length(v #> '{accommodation,houses}') > 0 then jsonb_build_object('description','Zakwaterowanie') else (v -> 'accommodation') - array['enabled','houses','surcharges'] end); end if;
  end if;
  if jsonb_typeof(v -> 'terms') = 'array' then
    result := jsonb_set(result,'{terms}',coalesce((select jsonb_agg(item - 'id' - 'durationNights' order by n)
      from jsonb_array_elements(v -> 'terms') with ordinality a(item,n)), '[]'::jsonb));
  end if;
  return result;
end;
$$;

-- Keep old clients from silently dropping fields they cannot represent and ensure
-- every referenced image belongs to this offer and its accommodation gallery.
create function public.guard_accommodation_houses() returns trigger
language plpgsql security definer set search_path = '' as $$
declare house jsonb; image_id text;
begin
  if tg_op = 'UPDATE' and old.description #> '{accommodation,houses}' is not null
    and new.description #> '{accommodation,houses}' is null then
    raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_accommodation_version';
  end if;
  if jsonb_typeof(new.description #> '{accommodation,houses}') = 'array' then
    for house in select value from jsonb_array_elements(new.description #> '{accommodation,houses}') loop
      if jsonb_typeof(house -> 'imageIds') <> 'array' then continue; end if;
      for image_id in select jsonb_array_elements_text(house -> 'imageIds') loop
        if not exists(select 1 from public.offer_images i where i.offer_id = new.id and i.category = 'accommodation' and i.id::text = image_id) then
          raise check_violation using message = 'Zdjęcie obiektu musi należeć do tej oferty.', constraint = 'offer_accommodation_image_scope';
        end if;
      end loop;
    end loop;
  end if;
  return new;
end;
$$;
create trigger offer_accommodation_houses_guard before insert or update of description on public.offers
for each row execute function public.guard_accommodation_houses();

create function public.guard_accommodation_image() returns trigger
language plpgsql security definer set search_path = '' as $$
declare parent public.offers; referenced boolean;
begin
  if old.category <> 'accommodation' or (tg_op = 'UPDATE' and new.offer_id = old.offer_id and new.category = old.category and new.id = old.id) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  select * into parent from public.offers where id = old.offer_id for update;
  if not found then if tg_op = 'DELETE' then return old; else return new; end if; end if;
  select exists(select 1 from jsonb_array_elements(case when jsonb_typeof(parent.description #> '{accommodation,houses}') = 'array' then parent.description #> '{accommodation,houses}' else '[]'::jsonb end) h where h -> 'imageIds' ? old.id::text) into referenced;
  if referenced then raise check_violation using message = 'Najpierw usuń zdjęcie z obiektu zakwaterowania.', constraint = 'offer_accommodation_image_in_use'; end if;
  if parent.status = 'published' and parent.description ? 'accommodation' and coalesce(parent.description #>> '{accommodation,enabled}','true') <> 'false'
    and not exists(select 1 from public.offer_images i where i.offer_id = old.offer_id and i.category = 'accommodation' and i.id <> old.id) then
    raise check_violation using message = 'Opublikowana oferta z zakwaterowaniem wymaga co najmniej jednego zdjęcia.', constraint = 'offers_published_accommodation_ready';
  end if;
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
create trigger offer_accommodation_image_guard before delete or update of id, offer_id, category on public.offer_images
for each row execute function public.guard_accommodation_image();
revoke all on function public.guard_accommodation_houses() from public;
revoke all on function public.guard_accommodation_image() from public;
