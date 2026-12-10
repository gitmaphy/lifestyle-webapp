-- Session 024: dashboard and reports (ADR-027). Reports stay inside the club, only owner/admin
-- see money, front desk sees today's counts without money, revenue reconciles with payments
-- minus refunds, utilisation counts bookings and blocks inside opening hours.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email) values
  ('c2400000-0000-0000-0000-000000000001', 'rp-owner@example.test'),
  ('c2400000-0000-0000-0000-000000000002', 'rp-staff@example.test'),
  ('c2400000-0000-0000-0000-000000000003', 'rp-member@example.test'),
  ('c2400000-0000-0000-0000-000000000004', 'rp-coach@example.test'),
  ('c2400000-0000-0000-0000-000000000005', 'rp-other@example.test');
insert into public.organizations (id, slug, name, timezone) values
  ('d2400000-0000-0000-0000-00000000000a', 'rp-club-a', 'Report Club A', 'Asia/Manila'),
  ('d2400000-0000-0000-0000-00000000000b', 'rp-club-b', 'Report Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d2400000-0000-0000-0000-00000000000a', 'tennis', true);
insert into public.org_members (org_id, user_id, role) values
  ('d2400000-0000-0000-0000-00000000000a', 'c2400000-0000-0000-0000-000000000001', 'owner'),
  ('d2400000-0000-0000-0000-00000000000a', 'c2400000-0000-0000-0000-000000000002', 'staff'),
  ('d2400000-0000-0000-0000-00000000000a', 'c2400000-0000-0000-0000-000000000003', 'member'),
  ('d2400000-0000-0000-0000-00000000000a', 'c2400000-0000-0000-0000-000000000004', 'coach'),
  ('d2400000-0000-0000-0000-00000000000b', 'c2400000-0000-0000-0000-000000000005', 'owner');
insert into public.org_settings (org_id, advance_days, cancel_cutoff_hours, max_hours_per_day, multi_day_enabled)
  values ('d2400000-0000-0000-0000-00000000000a', 30, 0, 8, true)
  on conflict (org_id) do update set advance_days = 30, cancel_cutoff_hours = 0, max_hours_per_day = 8,
    multi_day_enabled = true;
insert into public.facilities (id, org_id, facility_type, name) values
  ('e2400000-0000-0000-0000-000000000001', 'd2400000-0000-0000-0000-00000000000a', 'tennis', 'Courts');
insert into public.resources (id, org_id, facility_id, name) values
  ('f2400000-0000-0000-0000-000000000001', 'd2400000-0000-0000-0000-00000000000a', 'e2400000-0000-0000-0000-000000000001', 'Court 1'),
  ('f2400000-0000-0000-0000-000000000002', 'd2400000-0000-0000-0000-00000000000a', 'e2400000-0000-0000-0000-000000000001', 'Court 2');
-- Open 08:00–18:00 every day: 10 hours per court per day.
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'd2400000-0000-0000-0000-00000000000a', 'e2400000-0000-0000-0000-000000000001', d, '08:00', '18:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('d2400000-0000-0000-0000-00000000000a', 'e2400000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '08:00', '18:00', 'non_member', 400);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
create function pg_temp.day(p_days int) returns date language sql stable as $$
  select (now() at time zone 'Asia/Manila')::date + p_days;
$$;
create function pg_temp.slot(p_court int, p_days int, p_hour int, p_len int default 1) returns jsonb language sql stable as $$
  select jsonb_build_object('resource_id', 'f2400000-0000-0000-0000-00000000000' || p_court,
    'start', (pg_temp.day(p_days) + make_time(p_hour, 0, 0)) at time zone 'Asia/Manila',
    'end', (pg_temp.day(p_days) + make_time(p_hour + p_len, 0, 0)) at time zone 'Asia/Manila');
$$;
create temp table ids (k text primary key, id uuid);
create function pg_temp.id(p_k text) returns uuid language sql stable as $$ select id from ids where k = p_k; $$;
grant all on ids to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

-- Tomorrow: Court 1 booked 2 h (800), Court 2 booked 1 h (400); a 1 h block on Court 2.
select pg_temp.act_as('c2400000-0000-0000-0000-000000000003');
insert into ids select 'g1', public.create_booking_group('d2400000-0000-0000-0000-00000000000a',
  jsonb_build_array(pg_temp.slot(1, 1, 9, 2)));
insert into ids select 'g2', public.create_booking_group('d2400000-0000-0000-0000-00000000000a',
  jsonb_build_array(pg_temp.slot(2, 1, 9)));
reset role;
insert into public.resource_blocks (org_id, resource_id, during, reason)
  values ('d2400000-0000-0000-0000-00000000000a', 'f2400000-0000-0000-0000-000000000002',
          tstzrange((pg_temp.day(1) + time '12:00') at time zone 'Asia/Manila', (pg_temp.day(1) + time '13:00') at time zone 'Asia/Manila'),
          'Repairs');

-- Front desk takes both payments; the owner refunds 150 of the first.
select pg_temp.act_as('c2400000-0000-0000-0000-000000000002');
insert into ids select 'p1', public.record_payment(800, 'cash',
  (select b.id from public.bookings b where b.booking_group_id = pg_temp.id('g1')));
insert into ids select 'p2', public.record_payment(400, 'card',
  (select b.id from public.bookings b where b.booking_group_id = pg_temp.id('g2')));
select pg_temp.act_as('c2400000-0000-0000-0000-000000000001');
select lives_ok($$select public.record_refund(pg_temp.id('p1'), 150, 'Rain')$$, 'owner records a part refund');

------------------------------------------------------------------ owner
select results_eq($$select resource_name, open_hours, used_hours, bookings, booked_value
  from public.report_courts('d2400000-0000-0000-0000-00000000000a', pg_temp.day(1), pg_temp.day(1))$$,
  $$values ('Court 1'::text, 10.00::numeric, 2.00::numeric, 1, 800.00::numeric),
           ('Court 2'::text, 10.00::numeric, 2.00::numeric, 1, 400.00::numeric)$$,
  'courts: open hours, booked + blocked hours and booked value per court');
select results_eq($$select category, paid, refunded, net, payments
  from public.report_revenue('d2400000-0000-0000-0000-00000000000a', pg_temp.day(0), pg_temp.day(0))$$,
  $$values ('tennis'::text, 1200.00::numeric, 150.00::numeric, 1050.00::numeric, 2)$$,
  'revenue today by sport: paid, refunded, net');
select is((select sum(net) from public.report_revenue('d2400000-0000-0000-0000-00000000000a', pg_temp.day(-30), pg_temp.day(0))),
  (select sum(amount) from public.payments where org_id = 'd2400000-0000-0000-0000-00000000000a')
    - (select sum(amount) from public.refunds where org_id = 'd2400000-0000-0000-0000-00000000000a'),
  'revenue reconciles with the payments and refunds tables');
select is((select revenue_today from public.report_today('d2400000-0000-0000-0000-00000000000a')), 1050.00::numeric,
  'the dashboard shows today''s net revenue to the owner');
select is((select unpaid_reservations from public.report_today('d2400000-0000-0000-0000-00000000000a')), 0,
  'future bookings are not counted as owed yet');
select throws_ok($$select * from public.report_courts('d2400000-0000-0000-0000-00000000000a', pg_temp.day(0), pg_temp.day(400))$$,
  '22023', null, 'ranges are at most a year');
select throws_ok($$select * from public.report_memberships('d2400000-0000-0000-0000-00000000000a', pg_temp.day(0), pg_temp.day(-1))$$,
  '22023', null, 'a range must not end before it starts');
select is((select count(*)::int from public.report_memberships('d2400000-0000-0000-0000-00000000000a', pg_temp.day(-30), pg_temp.day(0))), 0,
  'memberships report runs (no plans yet)');

------------------------------------------------------------------ front desk: counts, no money
select pg_temp.act_as('c2400000-0000-0000-0000-000000000002');
select is((select revenue_today from public.report_today('d2400000-0000-0000-0000-00000000000a')), null,
  'front desk sees no revenue on the dashboard');
select is((select owed from public.report_today('d2400000-0000-0000-0000-00000000000a')), null,
  'or amounts owed');
select is((select sum(booked_value) from public.report_courts('d2400000-0000-0000-0000-00000000000a', pg_temp.day(1), pg_temp.day(1))), null,
  'or booked value per court');
select is((select sum(used_hours) from public.report_courts('d2400000-0000-0000-0000-00000000000a', pg_temp.day(1), pg_temp.day(1))), 4.00::numeric,
  'but sees court use');
select throws_ok($$select * from public.report_revenue('d2400000-0000-0000-0000-00000000000a', pg_temp.day(0), pg_temp.day(0))$$,
  '42501', null, 'front desk cannot run the revenue report');
select throws_ok($$select * from public.report_memberships('d2400000-0000-0000-0000-00000000000a', pg_temp.day(0), pg_temp.day(0))$$,
  '42501', null, 'or the memberships report');

------------------------------------------------------------------ coaches, members, other clubs
select pg_temp.act_as('c2400000-0000-0000-0000-000000000004');
select throws_ok($$select * from public.report_today('d2400000-0000-0000-0000-00000000000a')$$, '42501', null,
  'a coach sees no dashboard');
select pg_temp.act_as('c2400000-0000-0000-0000-000000000003');
select throws_ok($$select * from public.report_courts('d2400000-0000-0000-0000-00000000000a', pg_temp.day(0), pg_temp.day(1))$$,
  '42501', null, 'a member sees no reports');
select pg_temp.act_as('c2400000-0000-0000-0000-000000000005');
select throws_ok($$select * from public.report_revenue('d2400000-0000-0000-0000-00000000000a', pg_temp.day(0), pg_temp.day(0))$$,
  '42501', null, 'another club''s owner cannot read this club''s revenue');
select throws_ok($$select * from public.report_today('d2400000-0000-0000-0000-00000000000a')$$, '42501', null,
  'or its dashboard');

select * from finish();
rollback;
