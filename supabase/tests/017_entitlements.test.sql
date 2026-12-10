-- Session 017: free court hours and punch-card visits (ADR-021). Used inside the booking
-- transaction, given back on an early cancel or a club move, kept on a late cancel; monthly
-- reset; expired membership pays the non-member price; expiry reminders; who reads usage.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email) values
  ('c1700000-0000-0000-0000-000000000001', 'en-owner@example.test'),
  ('c1700000-0000-0000-0000-000000000002', 'en-staff@example.test'),
  ('c1700000-0000-0000-0000-000000000003', 'en-member@example.test'),
  ('c1700000-0000-0000-0000-000000000004', 'en-punch@example.test'),
  ('c1700000-0000-0000-0000-000000000005', 'en-other-owner@example.test');
insert into public.organizations (id, slug, name, timezone) values
  ('d1700000-0000-0000-0000-00000000000a', 'en-club-a', 'Entitlement Club A', 'Asia/Manila'),
  ('d1700000-0000-0000-0000-00000000000b', 'en-club-b', 'Entitlement Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d1700000-0000-0000-0000-00000000000a', 'tennis', true);
insert into public.org_members (org_id, user_id, role) values
  ('d1700000-0000-0000-0000-00000000000a', 'c1700000-0000-0000-0000-000000000001', 'owner'),
  ('d1700000-0000-0000-0000-00000000000a', 'c1700000-0000-0000-0000-000000000002', 'staff'),
  ('d1700000-0000-0000-0000-00000000000a', 'c1700000-0000-0000-0000-000000000003', 'member'),
  ('d1700000-0000-0000-0000-00000000000a', 'c1700000-0000-0000-0000-000000000004', 'member'),
  ('d1700000-0000-0000-0000-00000000000b', 'c1700000-0000-0000-0000-000000000005', 'owner');
insert into public.org_settings (org_id, advance_days, cancel_cutoff_hours, max_hours_per_day, multi_day_enabled)
  values ('d1700000-0000-0000-0000-00000000000a', 90, 24, 8, true)
  on conflict (org_id) do update set advance_days = 90, cancel_cutoff_hours = 24, max_hours_per_day = 8,
    multi_day_enabled = true;
insert into public.facilities (id, org_id, facility_type, name) values
  ('e1700000-0000-0000-0000-000000000001', 'd1700000-0000-0000-0000-00000000000a', 'tennis', 'Courts');
insert into public.resources (id, org_id, facility_id, name) values
  ('f1700000-0000-0000-0000-000000000001', 'd1700000-0000-0000-0000-00000000000a', 'e1700000-0000-0000-0000-000000000001', 'Court 1'),
  ('f1700000-0000-0000-0000-000000000002', 'd1700000-0000-0000-0000-00000000000a', 'e1700000-0000-0000-0000-000000000001', 'Court 2');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'd1700000-0000-0000-0000-00000000000a', 'e1700000-0000-0000-0000-000000000001', d, '06:00', '22:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('d1700000-0000-0000-0000-00000000000a', 'e1700000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'member', 300),
  ('d1700000-0000-0000-0000-00000000000a', 'e1700000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'non_member', 500);

create function pg_temp.today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Manila')::date;
$$;
-- An annual plan with 1.5 free tennis hours a month; a punch card with 10 visits.
insert into public.membership_plans (id, org_id, name, kind, price, currency) values
  ('91700000-0000-0000-0000-000000000001', 'd1700000-0000-0000-0000-00000000000a', 'Annual', 'annual', 9000, 'PHP');
insert into public.membership_plans (id, org_id, name, kind, price, currency, visits, valid_days) values
  ('91700000-0000-0000-0000-000000000002', 'd1700000-0000-0000-0000-00000000000a', 'Punch', 'punch_card', 2000, 'PHP', 10, 90);
insert into public.membership_plan_features (plan_id, org_id, facility_type, free_hours) values
  ('91700000-0000-0000-0000-000000000001', 'd1700000-0000-0000-0000-00000000000a', 'tennis', 1.5),
  ('91700000-0000-0000-0000-000000000002', 'd1700000-0000-0000-0000-00000000000a', 'tennis', 0);
insert into public.memberships (id, org_id, user_id, plan_id, starts_on, ends_on, price, currency) values
  ('a1700000-0000-0000-0000-000000000001', 'd1700000-0000-0000-0000-00000000000a', 'c1700000-0000-0000-0000-000000000003',
   '91700000-0000-0000-0000-000000000001', pg_temp.today() - 10, pg_temp.today() + 355, 9000, 'PHP'),
  -- Punch-card holder's earlier membership ended yesterday.
  ('a1700000-0000-0000-0000-000000000002', 'd1700000-0000-0000-0000-00000000000a', 'c1700000-0000-0000-0000-000000000004',
   '91700000-0000-0000-0000-000000000001', pg_temp.today() - 40, pg_temp.today() - 1, 9000, 'PHP');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
-- One slot item: court n, club day p_days after the 1st of next month (one club month for
-- every test), from p_hour for one hour.
create function pg_temp.base() returns date language sql stable as $$
  select (date_trunc('month', pg_temp.today()) + interval '1 month')::date;
$$;
create function pg_temp.slot(p_court int, p_days int, p_hour int) returns jsonb language sql stable as $$
  select jsonb_build_object('resource_id', 'f1700000-0000-0000-0000-00000000000' || p_court,
    'start', ((pg_temp.base() + p_days) + make_time(p_hour, 0, 0)) at time zone 'Asia/Manila',
    'end', ((pg_temp.base() + p_days) + make_time(p_hour + 1, 0, 0)) at time zone 'Asia/Manila');
$$;
create function pg_temp.book(p_items jsonb, p_user uuid default null) returns uuid language sql as $$
  select public.create_booking_group('d1700000-0000-0000-0000-00000000000a', p_items, p_user);
$$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

------------------------------------------------------------------ free hours
select pg_temp.act_as('c1700000-0000-0000-0000-000000000003');
select lives_ok($$insert into ids select 'g1', pg_temp.book(jsonb_build_array(pg_temp.slot(1, 3, 9)))$$, 'a member books an hour');
select is((select price from public.bookings where booking_group_id = (select id from ids where k = 'g1')), 0.00::numeric,
  'free hours cover the first hour');
select lives_ok($$insert into ids select 'g2', pg_temp.book(jsonb_build_array(pg_temp.slot(1, 4, 9), pg_temp.slot(2, 4, 9)))$$,
  'two more hours in one reservation');
select results_eq($$select price from public.bookings where booking_group_id = (select id from ids where k = 'g2') order by price$$,
  $$values (150.00::numeric), (300.00::numeric)$$, 'the last half hour free, the rest at the member price');
select is((select total from public.booking_groups where id = (select id from ids where k = 'g2')), 450.00::numeric,
  'the reservation total is what is charged');
select is((select sum(minutes)::int from public.entitlement_usage
           where membership_id = 'a1700000-0000-0000-0000-000000000001' and released_at is null), 90,
  'never more than the 90 free minutes');
select results_eq($$select free_minutes, used_minutes >= 0, plan_name from public.get_my_entitlements('d1700000-0000-0000-0000-00000000000a')$$,
  $$values (90, true, 'Annual'::text)$$, 'the member sees their free hours');

-- Early cancel (days ahead, cut-off 24 h) gives the 30 minutes back.
select lives_ok($$select public.cancel_booking((select id from public.bookings
  where booking_group_id = (select id from ids where k = 'g2') and price = 150))$$, 'cancel early');
select is((select sum(minutes)::int from public.entitlement_usage
           where membership_id = 'a1700000-0000-0000-0000-000000000001' and released_at is null), 60,
  'an early cancel gives the free time back');
select lives_ok($$insert into ids select 'g3', pg_temp.book(jsonb_build_array(pg_temp.slot(2, 5, 9)))$$, 'book again');
select is((select price from public.bookings where booking_group_id = (select id from ids where k = 'g3')), 150.00::numeric,
  'the given-back half hour is used again');

-- Front desk books for the member: same rules (no free time left this month → member price).
select pg_temp.act_as('c1700000-0000-0000-0000-000000000002');
select lives_ok($$insert into ids select 'g4', pg_temp.book(jsonb_build_array(pg_temp.slot(1, 6, 10)), 'c1700000-0000-0000-0000-000000000003')$$,
  'front desk books for the member');
select is((select price from public.bookings where booking_group_id = (select id from ids where k = 'g4')), 300.00::numeric,
  'front-desk bookings use the same free hours (none left this month)');

-- Moving a booking (cancel + rebook by the club) keeps it free.
select lives_ok($$insert into ids select 'g5', public.staff_move_booking((select id from public.bookings
  where booking_group_id = (select id from ids where k = 'g3')), 'f1700000-0000-0000-0000-000000000001',
  (pg_temp.slot(1, 5, 11) ->> 'start')::timestamptz, (pg_temp.slot(1, 5, 11) ->> 'end')::timestamptz)$$, 'the club moves a booking');
select is((select price from public.bookings where booking_group_id = (select id from ids where k = 'g5') and status = 'confirmed'),
  150.00::numeric, 'a moved booking keeps its free time');

-- Next club month: fresh free hours.
select pg_temp.act_as('c1700000-0000-0000-0000-000000000003');
select lives_ok($$insert into ids select 'g6', public.create_booking_group('d1700000-0000-0000-0000-00000000000a',
  jsonb_build_array(jsonb_build_object('resource_id', 'f1700000-0000-0000-0000-000000000002',
    'start', ((pg_temp.base() + interval '1 month')::date + time '08:00') at time zone 'Asia/Manila',
    'end', ((pg_temp.base() + interval '1 month')::date + time '09:00') at time zone 'Asia/Manila')))$$,
  'book on the 1st of the month after');
select is((select price from public.bookings where booking_group_id = (select id from ids where k = 'g6')), 0.00::numeric,
  'free hours start again each month');

------------------------------------------------------------------ expired + punch card
select pg_temp.act_as('c1700000-0000-0000-0000-000000000004');
select lives_ok($$insert into ids select 'p0', pg_temp.book(jsonb_build_array(pg_temp.slot(2, 3, 14)))$$, 'expired member books');
select is((select price from public.bookings where booking_group_id = (select id from ids where k = 'p0')), 500.00::numeric,
  'an expired membership pays the non-member price and has no free hours');
select pg_temp.act_as('c1700000-0000-0000-0000-000000000001');
select lives_ok($$insert into ids select 'pm', public.assign_membership('d1700000-0000-0000-0000-00000000000a',
  'c1700000-0000-0000-0000-000000000004', '91700000-0000-0000-0000-000000000002', pg_temp.today())$$, 'sell a punch card');
select pg_temp.act_as('c1700000-0000-0000-0000-000000000004');
select lives_ok($$insert into ids select 'p1', pg_temp.book(jsonb_build_array(pg_temp.slot(1, 8, 14), pg_temp.slot(1, 8, 15)))$$,
  'two hours in one booking');
select is((select visits_left from public.memberships where id = (select id from ids where k = 'pm')), 9,
  'one visit, however long the booking');
select lives_ok($$insert into ids select 'p2', pg_temp.book(jsonb_build_array(pg_temp.slot(2, 9, 14)))$$, 'another booking');
select is((select visits_left from public.memberships where id = (select id from ids where k = 'pm')), 8, 'another visit');
select lives_ok($$select public.cancel_booking((select id from public.bookings where booking_group_id = (select id from ids where k = 'p2')))$$,
  'cancel early');
select is((select visits_left from public.memberships where id = (select id from ids where k = 'pm')), 9,
  'an early cancel gives the visit back');
-- Late cancel: tomorrow, with a 7-day cut-off; front desk cancels and the visit stays used.
select lives_ok($$insert into ids select 'p3', public.create_booking_group('d1700000-0000-0000-0000-00000000000a',
  jsonb_build_array(jsonb_build_object('resource_id', 'f1700000-0000-0000-0000-000000000002',
    'start', ((pg_temp.today() + 1) + time '09:00') at time zone 'Asia/Manila',
    'end', ((pg_temp.today() + 1) + time '10:00') at time zone 'Asia/Manila')))$$, 'book tomorrow');
reset role;
update public.org_settings set cancel_cutoff_hours = 168 where org_id = 'd1700000-0000-0000-0000-00000000000a';
select pg_temp.act_as('c1700000-0000-0000-0000-000000000002');
select lives_ok($$select public.cancel_booking((select id from public.bookings
  where booking_group_id = (select id from ids where k = 'p3')))$$, 'front desk cancels inside the cut-off');
select is((select visits_left from public.memberships where id = (select id from ids where k = 'pm')), 8,
  'a late cancel keeps the visit used');
select pg_temp.act_as('c1700000-0000-0000-0000-000000000004');

------------------------------------------------------------------ who reads usage
select is((select count(*)::int from public.entitlement_usage where user_id <> 'c1700000-0000-0000-0000-000000000004'), 0,
  'a member reads only their own usage');
select throws_ok($$insert into public.entitlement_usage (org_id, membership_id, user_id, facility_type, kind, period_start, booking_group_id, minutes)
  values ('d1700000-0000-0000-0000-00000000000a', 'a1700000-0000-0000-0000-000000000001', 'c1700000-0000-0000-0000-000000000004',
  'tennis', 'visit', current_date, (select id from ids where k = 'p2'), 0)$$, '42501', null, 'no direct writes');
select pg_temp.act_as('c1700000-0000-0000-0000-000000000005');
select is((select count(*)::int from public.entitlement_usage), 0, 'another club reads nothing');

------------------------------------------------------------------ expiry reminder
reset role;
update public.memberships set ends_on = pg_temp.today() + 7 where id = 'a1700000-0000-0000-0000-000000000001';
select is(private.send_membership_expiry_reminders(), 1, 'a reminder 7 days before the end');
select is(private.send_membership_expiry_reminders(), 0, 'only once');
select pg_temp.act_as('c1700000-0000-0000-0000-000000000003');
select results_eq($$select kind::text, plan_name, ends_on from public.get_my_notifications('d1700000-0000-0000-0000-00000000000a')
  where kind::text = 'membership_expiring'$$,
  $$values ('membership_expiring'::text, 'Annual'::text, pg_temp.today() + 7)$$, 'the member sees it with the plan and end date');

select * from finish();
rollback;
