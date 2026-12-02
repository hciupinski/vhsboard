begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

select throws_ok($$insert into public.offers(slug,activity,title,subtitle,short_description,location,duration_days,price_from,booking_url,status,description)
values ('stary-cms','surf','Test oferty','Podtytuł','Opis oferty testowej','Hel',7,100,'https://example.test','draft','{}')$$,
'23514','Odśwież CMS przed zapisaniem oferty.','old CMS cannot insert trip without nights');

insert into public.offers(id,slug,activity,title,subtitle,short_description,location,duration_days,duration_nights,price_from,booking_url,status,description)
values ('91000000-0000-4000-8000-000000000099','test-nights','surf','Test oferty','Podtytuł','Opis oferty testowej','Hel',7,6,100,'https://example.test','draft','{}');
select throws_ok($$update public.offers set duration_days=8 where slug='test-nights'$$,
'23514','Odśwież CMS przed zapisaniem oferty.','old CMS cannot change days alone');
select lives_ok($$update public.offers set duration_days=1,duration_nights=0 where slug='test-nights'$$,'zero nights synchronizes to one day');
select throws_ok($$update public.offers set duration_days=4,duration_nights=1 where slug='test-nights'$$,
'23514','Odśwież CMS przed zapisaniem oferty.','inconsistent days and nights are rejected');
alter table public.offers disable trigger guard_offer_duration_nights;
update public.offers set duration_nights=null,duration_days=7 where slug='test-nights';
alter table public.offers enable trigger guard_offer_duration_nights;
select lives_ok($$update public.offers set duration_days=7,duration_nights=6 where slug='test-nights'$$,'verified legacy row can be backfilled without changing days');
alter table public.offers disable trigger guard_offer_duration_nights;
update public.offers set duration_nights=null where slug='test-nights';
alter table public.offers enable trigger guard_offer_duration_nights;
select throws_ok($$update public.offers set status='published' where slug='test-nights'$$,
'23514','Odśwież CMS przed zapisaniem oferty.','unresolved draft cannot be published');
select * from finish();
rollback;
