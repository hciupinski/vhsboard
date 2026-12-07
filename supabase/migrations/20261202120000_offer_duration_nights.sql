-- Historical day counts do not reliably identify nights. Leave them unresolved.
alter table public.offers add column duration_nights smallint
  check (duration_nights between 0 and 59);

create function public.guard_offer_duration_nights() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.offer_kind = 'trip' then
    if tg_op = 'INSERT' and new.duration_nights is null then
      raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_duration_version';
    end if;
    if tg_op = 'UPDATE' then
      if old.offer_kind <> 'trip' and new.duration_nights is null then
        raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_duration_version';
      end if;
      if old.duration_days is distinct from new.duration_days and old.duration_nights is not distinct from new.duration_nights then
        raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_duration_version';
      end if;
      if new.status = 'published' and old.status is distinct from 'published' and new.duration_nights is null then
        raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_duration_version';
      end if;
    end if;
    if new.duration_nights is not null and new.duration_days <> new.duration_nights + 1 then
      raise check_violation using message = 'Odśwież CMS przed zapisaniem oferty.', constraint = 'offer_duration_version';
    end if;
  elsif new.duration_nights is not null then
    raise check_violation using message = 'Liczba nocy dotyczy tylko wyjazdów.', constraint = 'offer_duration_kind';
  end if;
  return new;
end;
$$;

create trigger guard_offer_duration_nights
before insert or update on public.offers
for each row execute function public.guard_offer_duration_nights();
