-- Session 010: opening hours and prices. quote_price is the only price source.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

insert into auth.users (id, email) values
  ('ca000000-0000-0000-0000-000000000001', 'price-super@example.test'),
  ('ca000000-0000-0000-0000-000000000002', 'price-owner@example.test'),
  ('ca000000-0000-0000-0000-000000000003', 'price-staff@example.test'),
  ('ca000000-0000-0000-0000-000000000004', 'price-member@example.test'),
  ('ca000000-0000-0000-0000-000000000005', 'price-outsider@example.test');
insert into public.platform_admins (user_id) values ('ca000000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name, timezone) values
  ('da000000-0000-0000-0000-00000000000a', 'price-club-a', 'Price Club A', 'Asia/Manila'),
  ('da000000-0000-0000-0000-00000000000b', 'price-club-b', 'Price Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('da000000-0000-0000-0000-00000000000a', 'pickleball', true),
  ('da000000-0000-0000-0000-00000000000b', 'pickleball', true);
insert into public.org_members (org_id, user_id, role) values
  ('da000000-0000-0000-0000-00000000000a', 'ca000000-0000-0000-0000-000000000002', 'owner'),
  ('da000000-0000-0000-0000-00000000000a', 'ca000000-0000-0000-0000-000000000003', 'staff'),
  ('da000000-0000-0000-0000-00000000000a', 'ca000000-0000-0000-0000-000000000004', 'member'),
  ('da000000-0000-0000-0000-00000000000b', 'ca000000-0000-0000-0000-000000000005', 'owner');
insert into public.facilities (id, org_id, facility_type, name) values
  ('ea000000-0000-0000-0000-000000000001', 'da000000-0000-0000-0000-00000000000a', 'pickleball', 'Hall');
insert into public.resources (id, org_id, facility_id, name) values
  ('fa000000-0000-0000-0000-000000000001', 'da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', 'Court 1'),
  ('fa000000-0000-0000-0000-000000000002', 'da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', 'Court 2');

-- Session 016: the member price needs an active membership; every 'member' gets one.
insert into public.membership_plans (org_id, name, kind, price, currency)
  select distinct m.org_id, 'Test plan', 'annual'::public.membership_plan_kind, 0, 'PHP'
  from public.org_members m where m.role = 'member';
insert into public.memberships (org_id, user_id, plan_id, starts_on, ends_on, price, currency)
  select m.org_id, m.user_id, p.id, current_date - 30, current_date + 300, 0, 'PHP'
  from public.org_members m join public.membership_plans p on p.org_id = m.org_id and p.name = 'Test plan'
  where m.role = 'member';

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal1') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ owner sets hours and prices
-- 2027-01-11 is a Monday. Open 6:00–22:00 every day. Off-peak 6–17, peak 17–22.
select pg_temp.act_as('ca000000-0000-0000-0000-000000000002');
select lives_ok($$select public.set_facility_hours('ea000000-0000-0000-0000-000000000001', 60,
  '[{"weekday": 1, "open_time": "07:00", "close_time": "21:00"}]')$$, 'owner saves hours with the RPC');
select is((select count(*)::int from public.operating_hours), 1, 'days left out are closed');
select lives_ok($$select public.set_facility_hours('ea000000-0000-0000-0000-000000000001', 60,
  (select jsonb_agg(jsonb_build_object('weekday', d, 'open_time', '06:00', 'close_time', '22:00'))
   from generate_series(1, 7) d))$$, 'owner sets opening hours for every day');
select lives_ok($$update public.facilities set slot_minutes = 90 where id = 'ea000000-0000-0000-0000-000000000001'$$,
  'owner sets the slot length');
select throws_ok($$update public.facilities set slot_minutes = 45 where id = 'ea000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'slot length must be 30, 60, 90 or 120');
select throws_ok($$insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  values ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', 1, '06:00', '23:00')$$,
  '23505', null, 'one opening-hours row per day');
select lives_ok($$insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '17:00', 'member', 200),
  ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '17:00', '22:00', 'member', 300),
  ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'non_member', 400)$$,
  'owner adds peak, off-peak and non-member prices');
select lives_ok($$insert into public.price_rules (org_id, facility_id, resource_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', 'fa000000-0000-0000-0000-000000000002', '{1}', '06:00', '12:00', 'member', 150)$$,
  'a court rule may overlap a facility rule');
select throws_ok($$insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', '{6}', '16:00', '18:00', 'member', 250)$$,
  '23P01', null, 'overlapping rules at the same level are refused');
select throws_ok($$insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', '{1}', '22:00', '23:00', 'member', -1)$$,
  '23514', null, 'negative prices are refused');
select throws_ok($$insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', '{8}', '22:00', '23:00', 'member', 10)$$,
  '23514', null, 'days must be 1–7');
reset role;

------------------------------------------------------------------ quote_price
select pg_temp.act_as('ca000000-0000-0000-0000-000000000004');
select is(public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 09:00+08,2027-01-11 10:00+08)', 'ca000000-0000-0000-0000-000000000004'), 200.00,
  'member, off-peak, 1 hour');
select is(public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 18:00+08,2027-01-11 19:30+08)', 'ca000000-0000-0000-0000-000000000004'), 450.00,
  'member, peak, 90 minutes');
select is(public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 16:30+08,2027-01-11 17:30+08)', 'ca000000-0000-0000-0000-000000000004'), 250.00,
  'across off-peak and peak: each half at its own rate');
select is(public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 09:00+08,2027-01-11 10:00+08)'), 400.00,
  'guest (no user) pays the non-member price');
select is(public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000002',
  '[2027-01-11 09:00+08,2027-01-11 10:00+08)', 'ca000000-0000-0000-0000-000000000004'), 150.00,
  'court rule wins over the facility rule');
select is(public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000002',
  '[2027-01-12 09:00+08,2027-01-12 10:00+08)', 'ca000000-0000-0000-0000-000000000004'), 200.00,
  'court rule only on its days (Tuesday uses the facility price)');
select throws_ok($$select public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 05:00+08,2027-01-11 06:00+08)')$$, '22023', null, 'before opening is refused');
select throws_ok($$select public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 09:00+08,2027-01-12 10:00+08)')$$, '22023', null, 'more than 24 hours is refused');
select throws_ok($$select public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 09:00+08,2027-01-11 10:00+08)', 'ca000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'a member cannot quote for someone else');
reset role;

-- Staff may quote for a member.
select pg_temp.act_as('ca000000-0000-0000-0000-000000000003');
select is(public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 09:00+08,2027-01-11 10:00+08)', 'ca000000-0000-0000-0000-000000000004'), 200.00,
  'staff quote for a member');
select throws_ok($$insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('da000000-0000-0000-0000-00000000000a', 'ea000000-0000-0000-0000-000000000001', '{1}', '22:00', '23:00', 'member', 1)$$,
  '42501', null, 'staff cannot change prices');
select throws_ok($$select public.set_facility_hours('ea000000-0000-0000-0000-000000000001', 60, '[]')$$,
  '42501', null, 'staff cannot change hours');
reset role;

-- A gap in the price list: closed-off evening hour for members has no price.
select pg_temp.act_as('ca000000-0000-0000-0000-000000000002');
update public.operating_hours set close_time = '23:00'
where facility_id = 'ea000000-0000-0000-0000-000000000001' and weekday = 1;
reset role;
select pg_temp.act_as('ca000000-0000-0000-0000-000000000004');
select throws_ok($$select public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 22:00+08,2027-01-11 23:00+08)', 'ca000000-0000-0000-0000-000000000004')$$,
  '22023', null, 'open but unpriced time is refused, never free');
select is(public.get_facility_from_price('da000000-0000-0000-0000-00000000000a', 'pickleball'), 150.00,
  'from-price for a member is the lowest member price');
select is((select count(*)::int from public.price_rules), 4, 'members can read prices');
reset role;

------------------------------------------------------------------ other club, disabled feature
select pg_temp.act_as('ca000000-0000-0000-0000-000000000005');
select throws_ok($$select public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 09:00+08,2027-01-11 10:00+08)')$$, '42501', null, 'another club cannot quote');
select is_empty($$select 1 from public.price_rules$$, 'another club sees no prices');
select is(public.get_facility_from_price('da000000-0000-0000-0000-00000000000a', 'pickleball'), null,
  'another club gets no from-price');
reset role;

update public.org_features set enabled = false
where org_id = 'da000000-0000-0000-0000-00000000000a' and facility_type = 'pickleball';
select pg_temp.act_as('ca000000-0000-0000-0000-000000000004');
select throws_ok($$select public.quote_price('da000000-0000-0000-0000-00000000000a', 'fa000000-0000-0000-0000-000000000001',
  '[2027-01-11 09:00+08,2027-01-11 10:00+08)')$$, '22023', null, 'disabled feature: no quote');
select is(public.get_facility_from_price('da000000-0000-0000-0000-00000000000a', 'pickleball'), null,
  'disabled feature: no from-price');
select is_empty($$select 1 from public.operating_hours$$, 'disabled feature: hours hidden');
reset role;

select ok(exists (select 1 from public.audit_log where entity = 'price_rules'
  and actor_id = 'ca000000-0000-0000-0000-000000000002'), 'price changes are audited');

select * from finish();
rollback;
