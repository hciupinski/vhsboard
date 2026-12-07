-- Structured price lists are optional for older offers. Existing excluded text is unchanged.
create or replace function public.vhs_content_base(v jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare result jsonb := v - array['schemaVersion','resort','training','transport','insurance','priceNote','showRentalLink','highlightIcons','mandatoryCosts','optionalCosts','refundableDeposits'];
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

create function public.vhs_valid_price_items(v jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare category text; item jsonb; amount numeric;
begin
  foreach category in array array['mandatoryCosts','optionalCosts','refundableDeposits'] loop
    if not (v ? category) then continue; end if;
    if jsonb_typeof(v -> category) <> 'array' or jsonb_array_length(v -> category) > 30 then return false; end if;
    for item in select value from jsonb_array_elements(v -> category) loop
      if jsonb_typeof(item) <> 'object'
        or jsonb_typeof(item -> 'name') is distinct from 'string'
        or public.vhs_js_trim(item ->> 'name') = ''
        or public.vhs_utf16_length(public.vhs_js_trim(item ->> 'name')) > 120
        or jsonb_typeof(item -> 'description') is distinct from 'string'
        or public.vhs_utf16_length(public.vhs_js_trim(item ->> 'description')) > 5000
        or jsonb_typeof(item -> 'currency') is distinct from 'string'
        or item ->> 'currency' not in ('PLN','EUR')
        or jsonb_typeof(item -> 'amount') is distinct from 'number' then return false; end if;
      amount := (item ->> 'amount')::numeric;
      if amount > 500000 or amount < (case when category = 'optionalCosts' then -500000 else 0 end)
        or amount * 100 <> trunc(amount * 100) then return false; end if;
    end loop;
  end loop;
  return true;
exception when others then return false;
end;
$$;

create function public.guard_offer_price_items() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and exists (
    select 1 from unnest(array['mandatoryCosts','optionalCosts','refundableDeposits']) k
    where old.description ? k and not (new.description ? k)
  ) then
    raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_price_items_downgrade';
  end if;
  if not public.vhs_valid_price_items(new.description) then
    raise check_violation using message = 'Nieprawidłowe pozycje ceny.', constraint = 'offer_price_items_invalid';
  end if;
  return new;
end;
$$;
create trigger offer_price_items_guard before insert or update on public.offers
for each row execute function public.guard_offer_price_items();
revoke all on function public.vhs_valid_price_items(jsonb) from public, anon, authenticated;
revoke all on function public.guard_offer_price_items() from public, anon, authenticated;
