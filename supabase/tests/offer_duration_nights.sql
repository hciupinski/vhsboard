begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

select lives_ok($$insert into public.offers(slug,activity,title,subtitle,short_description,location,duration_days,price_from,booking_url,status,description)
values ('stary-cms','surf','Test oferty','Podtytuł','Opis oferty testowej','Hel',7,100,'https://example.test','draft','{}')$$,
'older CMS can create a draft without new duration data');

select lives_ok($$insert into public.offers(id,slug,activity,title,subtitle,short_description,location,duration_days,duration_nights,duration_edit_token,price_from,booking_url,status,description)
values ('91000000-0000-4000-8000-000000000099','test-nights','surf','Test oferty','Podtytuł','Opis oferty testowej','Hel',7,null,gen_random_uuid(),100,'https://example.test','draft','{}')$$,
'current CMS saves days without accommodation or a fabricated number of nights');
select throws_ok($$update public.offers set duration_days=8 where slug='test-nights'$$,
'23514','Odśwież CMS przed zapisaniem oferty.','older CMS cannot change days');
select lives_ok($$update public.offers set duration_days=8,duration_edit_token=gen_random_uuid() where slug='test-nights'$$,
'current CMS can change days independently');
select lives_ok($$update public.offers set duration_nights=2,duration_edit_token=gen_random_uuid() where slug='test-nights'$$,
'current CMS can store confirmed nights without altering days');
select is((select duration_days from public.offers where slug='test-nights'), 8::smallint, 'nights do not overwrite days');
select throws_ok($$update public.offers set duration_nights=3 where slug='test-nights'$$,
'23514','Odśwież CMS przed zapisaniem oferty.','older CMS cannot change nights');
select throws_ok($$update public.offers set description='{"accommodation":{"enabled":true,"description":"Domek"}}'::jsonb where slug='test-nights'$$,
'23514','Odśwież CMS przed zapisaniem oferty.','older CMS cannot change accommodation');
insert into public.offers(slug,activity,title,subtitle,short_description,location,duration_days,duration_nights,price_from,booking_url,status,description)
values ('stary-cms-nights','surf','Test oferty','Podtytuł','Opis','Hel',7,6,100,'https://example.test','draft','{}');
select is((select duration_days_confirmed from public.offers where slug='stary-cms-nights'),false,'nights-based older CMS cannot confirm inferred days');
select ok(public.valid_term_nights('{"terms":[{"durationNights":0},{"durationNights":5}]}'::jsonb),'valid term nights accepted');
select ok(not public.valid_term_nights('{"terms":[{"durationNights":1.5}]}'::jsonb),'fractional nights rejected');
select ok(not public.valid_term_nights('{"terms":[{"durationNights":60}]}'::jsonb),'out-of-range nights rejected');
select ok(not public.valid_term_nights('{"terms":[{"durationNights":"2"}]}'::jsonb),'string nights rejected');
select is(public.vhs_content_base('{"terms":[{"label":"a","durationNights":4}]}'::jsonb), '{"terms":[{"label":"a"}]}'::jsonb, 'legacy validator receives a compatible projection');
select lives_ok($$insert into public.offers(id,slug,offer_kind,activity,title,subtitle,short_description,location,duration_days,duration_edit_token,price_from,booking_url,status,description)
values ('91000000-0000-4000-8000-000000000098','test-camp','day_camp','wake','Obóz','Podtytuł','Opis obozu','Hel',5,gen_random_uuid(),100,'https://example.test','draft',
'{"terms":[{"id":"91000000-0000-4000-8000-000000000001","durationNights":3}]}'::jsonb)$$,'camp term nights can be stored in a draft');
select throws_ok($$update public.offers set description='{"terms":[{"id":"91000000-0000-4000-8000-000000000001"}]}'::jsonb where slug='test-camp'$$,
'23514','Odśwież CMS przed zapisaniem oferty.','old CMS cannot erase term nights');
select throws_ok($$update public.offers set description='{"terms":[{"id":"91000000-0000-4000-8000-000000000001","durationNights":-1}]}'::jsonb, duration_edit_token=gen_random_uuid() where slug='test-camp'$$,
'23514','Nieprawidłowa liczba nocy turnusu.','invalid term nights cannot be saved even in a draft');
select ok(public.is_valid_day_camp_content('{"paragraphs":["a"],"highlights":["a"],"included":["a"],"excluded":["a"],"dayProgram":[{"time":"09:00","text":"a"}],"venueDescription":"a","parentInfo":{"ageRange":"a","supervision":"a","safety":"a"},"terms":[{"label":"a","startDate":"2027-02-01","endDate":"2027-02-05","bookingUrl":"https://example.test","durationNights":3,"priceOptions":[{"label":"a","price":100}]}],"accommodation":{"description":"Domek"}}'::jsonb), 'published camp content accepts per-term nights');
select * from finish();
rollback;
