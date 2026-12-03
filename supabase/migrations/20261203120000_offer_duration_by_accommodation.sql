-- A fresh token distinguishes this CMS from older versions that cannot edit
-- independent day/night values or preserve nights on individual terms.
alter table public.offers add column duration_edit_token uuid;
-- Existing rows retain their historical day count; new overnight offers explicitly
-- mark the placeholder as unconfirmed until an administrator enters days.
alter table public.offers add column duration_days_confirmed boolean not null default true;

create or replace function public.guard_offer_duration_nights() returns trigger
language plpgsql set search_path = '' as $$
declare
  accommodation_enabled boolean := new.description ? 'accommodation'
    and coalesce(new.description #>> '{accommodation,enabled}', 'true') <> 'false';
begin
  -- A previous CMS version entered nights and inferred days.  Its INSERT did
  -- not confirm a day count, regardless of the database default for old rows.
  if tg_op = 'INSERT' and new.offer_kind = 'trip' and new.duration_edit_token is null and new.duration_nights is not null then
    new.duration_days_confirmed := false;
  end if;
  if tg_op = 'UPDATE' and new.duration_edit_token is not distinct from old.duration_edit_token and (
    new.duration_days is distinct from old.duration_days
    or new.duration_days_confirmed is distinct from old.duration_days_confirmed
    or new.duration_nights is distinct from old.duration_nights
    or ((old.description ? 'accommodation' and coalesce(old.description #>> '{accommodation,enabled}', 'true') <> 'false') is distinct from accommodation_enabled
      and (old.duration_edit_token is not null or old.duration_nights is not null
        or (old.offer_kind = 'day_camp' and exists (
          select 1 from jsonb_array_elements(coalesce(old.description -> 'terms', '[]'::jsonb)) old_term
          where old_term ? 'durationNights'
        ))))
    or (old.offer_kind = 'day_camp' and old.description -> 'terms' is distinct from new.description -> 'terms' and exists (
      select 1 from jsonb_array_elements(coalesce(old.description -> 'terms', '[]'::jsonb)) old_term
      where old_term ? 'durationNights'
    ))
  ) then
    raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_duration_version';
  end if;
  if new.offer_kind = 'day_camp' and not public.valid_term_nights(new.description) then
    raise check_violation using message = 'Nieprawidłowa liczba nocy turnusu.', constraint = 'offer_term_nights_invalid';
  end if;
  if new.offer_kind <> 'trip' and new.duration_nights is not null then
    raise check_violation using message = 'Liczba nocy dotyczy tylko wyjazdów.', constraint = 'offer_duration_kind';
  end if;
  if new.status = 'published' then
    if not accommodation_enabled and not new.duration_days_confirmed then
      raise check_violation using message = 'Podaj liczbę dni.', constraint = 'offer_duration_required';
    end if;
    if accommodation_enabled then
      if new.offer_kind = 'trip' and new.duration_nights is null and (
        tg_op = 'INSERT' or old.status is distinct from 'published'
        or old.duration_nights is distinct from new.duration_nights
        or (old.description ? 'accommodation' and coalesce(old.description #>> '{accommodation,enabled}', 'true') <> 'false') is distinct from accommodation_enabled
      ) then
        raise check_violation using message = 'Podaj liczbę noclegów.', constraint = 'offer_duration_required';
      end if;
      if new.offer_kind = 'day_camp' and exists (
        select 1 from jsonb_array_elements(coalesce(new.description -> 'terms', '[]'::jsonb)) term
        where not (term ? 'durationNights') or term -> 'durationNights' = 'null'::jsonb
      ) and (
        tg_op = 'INSERT' or old.status is distinct from 'published'
        or old.description -> 'terms' is distinct from new.description -> 'terms'
        or (old.description ? 'accommodation' and coalesce(old.description #>> '{accommodation,enabled}', 'true') <> 'false') is distinct from accommodation_enabled
      ) then
        raise check_violation using message = 'Podaj liczbę noclegów każdego turnusu.', constraint = 'offer_duration_required';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- Keep the existing legacy content validator, which rejects unknown term keys.
create or replace function public.vhs_content_base(v jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare result jsonb := v - array['schemaVersion','resort','training','transport','insurance','priceNote','showRentalLink','highlightIcons'];
begin
  if v ? 'accommodation' then
    if v #>> '{accommodation,enabled}' = 'false' then result := result - 'accommodation';
    else result := jsonb_set(result,'{accommodation}',(v -> 'accommodation') - 'enabled'); end if;
  end if;
  if jsonb_typeof(v -> 'terms') = 'array' then
    result := jsonb_set(result,'{terms}',coalesce((select jsonb_agg(item - 'id' - 'durationNights' order by n)
      from jsonb_array_elements(v -> 'terms') with ordinality a(item,n)), '[]'::jsonb));
  end if;
  return result;
end;
$$;

create function public.valid_term_nights(v jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare term jsonb; value numeric;
begin
  if not (v ? 'terms') then return true; end if;
  if jsonb_typeof(v -> 'terms') <> 'array' then return false; end if;
  for term in select * from jsonb_array_elements(v -> 'terms') loop
    if term ? 'durationNights' and term -> 'durationNights' <> 'null'::jsonb then
      if jsonb_typeof(term -> 'durationNights') <> 'number' then return false; end if;
      value := (term ->> 'durationNights')::numeric;
      if value <> trunc(value) or value < 0 or value > 59 then return false; end if;
    end if;
  end loop;
  return true;
end;
$$;
create or replace function public.is_valid_day_camp_content(p_content jsonb)
returns boolean language sql stable set search_path = '' as $$
  select coalesce(public.valid_term_nights(p_content)
    and public.vhs_valid_highlight_icons(p_content)
    and public.is_valid_day_camp_content_legacy(public.vhs_content_base(p_content))
    and public.is_valid_offer_sections(p_content,'day_camp',true), false);
$$;
