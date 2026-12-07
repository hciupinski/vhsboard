-- The legacy validator requires a non-empty excluded list. Supply a validation-only
-- placeholder when the retired field is absent or empty; stored content is unchanged.
create or replace function public.vhs_content_base(v jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare result jsonb := v - array['schemaVersion','resort','training','transport','insurance','priceNote','showRentalLink','highlightIcons','mandatoryCosts','optionalCosts','refundableDeposits'];
begin
  if v ? 'accommodation' then
    if v #>> '{accommodation,enabled}' = 'false' then result := result - 'accommodation';
    else result := jsonb_set(result,'{accommodation}',case when jsonb_typeof(v #> '{accommodation,houses}') = 'array' and jsonb_array_length(v #> '{accommodation,houses}') > 0 then jsonb_build_object('description','Zakwaterowanie') else (v -> 'accommodation') - array['enabled','houses','surcharges'] end); end if;
  end if;
  if jsonb_typeof(v -> 'terms') = 'array' then
    result := jsonb_set(result,'{terms}',coalesce((select jsonb_agg(item - 'id' - 'durationNights' order by n)
      from jsonb_array_elements(v -> 'terms') with ordinality a(item,n)), '[]'::jsonb));
  end if;
  if not (result ? 'excluded') or result -> 'excluded' = '[]'::jsonb then
    result := jsonb_set(result, '{excluded}', jsonb_build_array('legacy validation placeholder'));
  end if;
  return result;
end;
$$;
