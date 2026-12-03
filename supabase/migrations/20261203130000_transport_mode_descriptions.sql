-- Preserve legacy transport while allowing optional descriptions per mode.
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
    if not public.vhs_section_text(s,'description',5000,complete and k <> 'transport') then return false; end if;
    if k = 'accommodation' then
      if not public.has_only_json_keys(s,array['enabled','description']) then return false; end if;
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
      if not coalesce(public.has_only_json_keys(s,array['enabled','description','type','types','customType','modeDescriptions','journeys'])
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

      if s ? 'modeDescriptions' then
        if not coalesce(public.has_only_json_keys(s -> 'modeDescriptions',array['coach','plane','train','own','other','vhs_bus']),false) then return false; end if;
        foreach field in array array['coach','plane','train','own','other','vhs_bus'] loop
          if (s -> 'modeDescriptions') ? field and (not public.vhs_section_text(s -> 'modeDescriptions',field,500)
            or public.vhs_utf16_length(public.vhs_js_trim(s #>> array['modeDescriptions',field])) > 500) then return false; end if;
        end loop;
      end if;
      if complete and not public.vhs_section_text(s,'description',5000,true)
        and exists (select 1 from jsonb_array_elements_text(modes) mode
          where not coalesce(public.vhs_section_text(s -> 'modeDescriptions',mode,500,true),false))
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


create or replace function public.guard_offer_content_version()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (
    (old.description -> 'schemaVersion' = '2'::jsonb and new.description -> 'schemaVersion' is distinct from '2'::jsonb)
    or (old.description ? 'highlightIcons' and not (new.description ? 'highlightIcons'))
    or (old.description ? 'showRentalLink' and not (new.description ? 'showRentalLink'))
    or (old.description ? 'priceNote' and not (new.description ? 'priceNote'))
    or (old.description #> '{transport,types}' is not null and new.description #> '{transport,types}' is null)
    or (old.description #> '{transport,modeDescriptions}' is not null and new.description #> '{transport,modeDescriptions}' is null)
  ) then
    raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_content_version_downgrade';
  end if;
  if not public.vhs_valid_highlight_icons(new.description) or (
    (new.description -> 'schemaVersion' = '2'::jsonb
    or new.description ? 'showRentalLink'
    or new.description ? 'priceNote'
    or new.description #> '{transport,types}' is not null)
    and not public.is_valid_offer_sections(new.description,new.offer_kind,false)
  ) then
    raise check_violation using message = 'Nieprawidłowa struktura sekcji oferty.', constraint = 'offer_content_sections_invalid';
  end if;
  if (tg_op = 'INSERT' or
    (select jsonb_agg(case when jsonb_typeof(item) = 'string' then to_jsonb(public.vhs_js_trim(item #>> '{}')) else item end order by n)
      from jsonb_array_elements(case when jsonb_typeof(new.description -> 'paragraphs') = 'array' then new.description -> 'paragraphs' else '[]'::jsonb end) with ordinality a(item,n))
    is distinct from
    (select jsonb_agg(case when jsonb_typeof(item) = 'string' then to_jsonb(public.vhs_js_trim(item #>> '{}')) else item end order by n)
      from jsonb_array_elements(case when jsonb_typeof(old.description -> 'paragraphs') = 'array' then old.description -> 'paragraphs' else '[]'::jsonb end) with ordinality a(item,n)))
    and jsonb_typeof(new.description -> 'paragraphs') = 'array'
    and exists (select 1 from jsonb_array_elements(new.description -> 'paragraphs') item
      where jsonb_typeof(item) = 'string' and public.vhs_utf16_length(public.vhs_js_trim(item #>> '{}')) > 5000)
  then
    raise check_violation using message = 'Opis przekracza dopuszczalną długość.', constraint = 'offer_paragraphs_length';
  end if;
  if jsonb_typeof(new.description #> '{accommodation,description}') = 'string'
    and public.vhs_utf16_length(public.vhs_js_trim(new.description #>> '{accommodation,description}')) > 5000 then
    raise check_violation using message = 'Opis przekracza dopuszczalną długość.', constraint = 'offer_accommodation_text_length';
  end if;
  if not public.vhs_camp_long_text_valid(new.description) then
    raise check_violation using message = 'Opis przekracza dopuszczalną długość.', constraint = 'offer_camp_text_length';
  end if;
  return new;
end;
$$;

