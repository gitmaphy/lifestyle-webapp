-- Session 021: coaches and lessons (ADR-024). Who sets up coaches, availability and lesson
-- types; a lesson books coach + court together or nothing; coach double-booking blocked; lesson
-- price from the lesson type, no free hours used; coaches see only their own students.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email) values
  ('c2100000-0000-0000-0000-000000000001', 'cl-owner@example.test'),
  ('c2100000-0000-0000-0000-000000000002', 'cl-staff@example.test'),
  ('c2100000-0000-0000-0000-000000000003', 'cl-coach1@example.test'),
  ('c2100000-0000-0000-0000-000000000004', 'cl-coach2@example.test'),
  ('c2100000-0000-0000-0000-000000000005', 'cl-member1@example.test'),
  ('c2100000-0000-0000-0000-000000000006', 'cl-member2@example.test'),
  ('c2100000-0000-0000-0000-000000000007', 'cl-other-owner@example.test');
insert into public.profiles (id, full_name) values ('c2100000-0000-0000-0000-000000000005', 'Member 1')
  on conflict (id) do update set full_name = 'Member 1';
insert into public.organizations (id, slug, name, timezone) values
  ('d2100000-0000-0000-0000-00000000000a', 'cl-club-a', 'Coach Club A', 'Asia/Manila'),
  ('d2100000-0000-0000-0000-00000000000b', 'cl-club-b', 'Coach Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d2100000-0000-0000-0000-00000000000a', 'tennis', true);
insert into public.org_members (org_id, user_id, role) values
  ('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000001', 'owner'),
  ('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000002', 'staff'),
  ('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000003', 'coach'),
  ('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000004', 'coach'),
  ('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000005', 'member'),
  ('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000006', 'member'),
  ('d2100000-0000-0000-0000-00000000000b', 'c2100000-0000-0000-0000-000000000007', 'owner');
insert into public.org_settings (org_id, advance_days, cancel_cutoff_hours, max_hours_per_day, multi_day_enabled)
  values ('d2100000-0000-0000-0000-00000000000a', 30, 24, 8, true)
  on conflict (org_id) do update set advance_days = 30, cancel_cutoff_hours = 24, max_hours_per_day = 8;
insert into public.facilities (id, org_id, facility_type, name) values
  ('e2100000-0000-0000-0000-000000000001', 'd2100000-0000-0000-0000-00000000000a', 'tennis', 'Courts');
insert into public.resources (id, org_id, facility_id, name) values
  ('f2100000-0000-0000-0000-000000000001', 'd2100000-0000-0000-0000-00000000000a', 'e2100000-0000-0000-0000-000000000001', 'Court 1'),
  ('f2100000-0000-0000-0000-000000000002', 'd2100000-0000-0000-0000-00000000000a', 'e2100000-0000-0000-0000-000000000001', 'Court 2');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'd2100000-0000-0000-0000-00000000000a', 'e2100000-0000-0000-0000-000000000001', d, '06:00', '22:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('d2100000-0000-0000-0000-00000000000a', 'e2100000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'member', 300),
  ('d2100000-0000-0000-0000-00000000000a', 'e2100000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'non_member', 500);
-- Member 1 has free court hours, which lessons must not use.
insert into public.membership_plans (id, org_id, name, kind, price, currency) values
  ('92100000-0000-0000-0000-000000000001', 'd2100000-0000-0000-0000-00000000000a', 'Annual', 'annual', 9000, 'PHP');
insert into public.membership_plan_features (plan_id, org_id, facility_type, free_hours) values
  ('92100000-0000-0000-0000-000000000001', 'd2100000-0000-0000-0000-00000000000a', 'tennis', 4);
insert into public.memberships (org_id, user_id, plan_id, starts_on, ends_on, price, currency) values
  ('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000005', '92100000-0000-0000-0000-000000000001',
   current_date - 5, current_date + 360, 9000, 'PHP');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
create function pg_temp.day() returns date language sql stable as $$
  select (now() at time zone 'Asia/Manila')::date + 3;
$$;
create function pg_temp.at(p_hour int) returns timestamptz language sql stable as $$
  select (pg_temp.day() + make_time(p_hour, 0, 0)) at time zone 'Asia/Manila';
$$;
create temp table ids (k text primary key, id uuid);
create function pg_temp.id(p_k text) returns uuid language sql stable as $$ select id from ids where k = p_k; $$;
grant all on ids to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

------------------------------------------------------------------ set-up by owner/admin only
select pg_temp.act_as('c2100000-0000-0000-0000-000000000002');
select throws_ok($$select public.save_coach('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000003', 'Coach 1', '{tennis}')$$,
  '42501', null, 'front desk cannot set up coaches');
select pg_temp.act_as('c2100000-0000-0000-0000-000000000001');
select throws_ok($$select public.save_coach('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000005', 'Member 1', '{tennis}')$$,
  '22023', null, 'only people with the coach role can be coaches');
select lives_ok($$insert into ids select 'c1', public.save_coach('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000003', 'Coach 1', '{tennis}', 'Ten years of coaching')$$,
  'the owner sets up a coach');
select lives_ok($$insert into ids select 'c2', public.save_coach('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000004', 'Coach 2', '{tennis}')$$,
  'and a second coach');
select throws_ok($$select public.save_coach('d2100000-0000-0000-0000-00000000000a', 'c2100000-0000-0000-0000-000000000004', 'Coach 2', '{gym}')$$,
  '22023', null, 'a coach can only teach sports the club offers');
select throws_ok($$select public.set_coach_availability(pg_temp.id('c1'), '[{"weekday": 1, "start": "12:00", "end": "08:00"}]')$$,
  '22023', null, 'availability needs an end after its start');
select lives_ok($$select public.set_coach_availability(pg_temp.id('c1'),
  (select jsonb_agg(jsonb_build_object('weekday', d, 'start', '08:00', 'end', '12:00')) from generate_series(1, 7) d))$$,
  'the owner sets the coach''s week');
select lives_ok($$select public.set_coach_availability(pg_temp.id('c2'),
  (select jsonb_agg(jsonb_build_object('weekday', d, 'start', '08:00', 'end', '12:00')) from generate_series(1, 7) d))$$,
  'and the second coach''s week');
select throws_ok($$select public.save_lesson_type('d2100000-0000-0000-0000-00000000000a', 'tennis', 'Odd', 45, 1000)$$,
  '22023', null, 'lessons come in 30-minute steps');
select lives_ok($$insert into ids select 'lt', public.save_lesson_type('d2100000-0000-0000-0000-00000000000a', 'tennis', 'Private lesson', 60, 1200)$$,
  'the owner adds a one-hour lesson at 1,200');

------------------------------------------------------------------ members book
select pg_temp.act_as('c2100000-0000-0000-0000-000000000005');
select is((select count(*)::int from public.coaches), 2, 'members see the club''s coaches');
select throws_ok($$insert into public.lesson_types (org_id, facility_type, name, minutes, price, currency)
  values ('d2100000-0000-0000-0000-00000000000a', 'tennis', 'Free', 60, 0, 'PHP')$$, '42501', null,
  'members cannot add lesson types');
select is((select count(*)::int from public.get_lesson_times('d2100000-0000-0000-0000-00000000000a', pg_temp.id('c1'), pg_temp.id('lt'), pg_temp.day())), 4,
  'one-hour lessons start on the court slots from 8:00 to 11:00');
select lives_ok($$insert into ids select 'g1', public.book_lesson('d2100000-0000-0000-0000-00000000000a', pg_temp.id('c1'), pg_temp.id('lt'),
  'f2100000-0000-0000-0000-000000000001', pg_temp.at(9))$$, 'a member books a lesson with a court');
select results_eq($$select price, coach_id from public.bookings where booking_group_id = pg_temp.id('g1')$$,
  $$values (1200.00::numeric, pg_temp.id('c1'))$$, 'priced by the lesson type, free court hours not used');
select is((select count(*)::int from public.entitlement_usage where booking_group_id = pg_temp.id('g1') and released_at is null), 0,
  'no free hours are used for a lesson');

select pg_temp.act_as('c2100000-0000-0000-0000-000000000006');
select throws_ok($$select public.book_lesson('d2100000-0000-0000-0000-00000000000a', pg_temp.id('c1'), pg_temp.id('lt'),
  'f2100000-0000-0000-0000-000000000002', pg_temp.at(9))$$, '23P01', null, 'a coach can''t teach two lessons at once');
select throws_ok($$select public.book_lesson('d2100000-0000-0000-0000-00000000000a', pg_temp.id('c2'), pg_temp.id('lt'),
  'f2100000-0000-0000-0000-000000000001', pg_temp.at(9))$$, '23P01', null, 'a lesson needs its court free');
select is((select count(*)::int from public.bookings where user_id = 'c2100000-0000-0000-0000-000000000006'), 0,
  'a failed lesson books nothing (no court, no coach)');
select throws_ok($$select public.book_lesson('d2100000-0000-0000-0000-00000000000a', pg_temp.id('c2'), pg_temp.id('lt'),
  'f2100000-0000-0000-0000-000000000002', pg_temp.at(14))$$, '22023', null, 'not outside the coach''s hours');

------------------------------------------------------------------ coaches see only their own
select pg_temp.act_as('c2100000-0000-0000-0000-000000000003');
select results_eq($$select student_name, lesson_name from public.coach_my_lessons('d2100000-0000-0000-0000-00000000000a', current_date)$$,
  $$values ('Member 1'::text, 'Private lesson'::text)$$, 'a coach sees their lesson and student');
select pg_temp.act_as('c2100000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.coach_my_lessons('d2100000-0000-0000-0000-00000000000a', current_date))
          + (select count(*)::int from public.bookings), 0, 'another coach sees none of those students or bookings');
select pg_temp.act_as('c2100000-0000-0000-0000-000000000007');
select is((select count(*)::int from public.coaches) + (select count(*)::int from public.lesson_types), 0,
  'another club sees no coaches or lessons');

select pg_temp.act_as('c2100000-0000-0000-0000-000000000002');
select throws_ok($$select public.staff_move_booking((select id from public.bookings where booking_group_id = pg_temp.id('g1')),
  'f2100000-0000-0000-0000-000000000002', pg_temp.at(10), pg_temp.at(11))$$, '22023', null,
  'staff can''t move a lesson (it would lose its coach)');

-- A coach who is no longer an active coach at the club can't be booked.
reset role;
update public.org_members set role = 'member'
where org_id = 'd2100000-0000-0000-0000-00000000000a' and user_id = 'c2100000-0000-0000-0000-000000000004';
select pg_temp.act_as('c2100000-0000-0000-0000-000000000006');
select throws_ok($$select public.book_lesson('d2100000-0000-0000-0000-00000000000a', pg_temp.id('c2'), pg_temp.id('lt'),
  'f2100000-0000-0000-0000-000000000002', pg_temp.at(11))$$, '22023', null, 'a former coach can''t be booked');

------------------------------------------------------------------ cancel frees the coach
select pg_temp.act_as('c2100000-0000-0000-0000-000000000005');
select lives_ok($$select public.cancel_booking((select id from public.bookings where booking_group_id = pg_temp.id('g1')))$$,
  'the member cancels before the cut-off; the coach is free again');

select * from finish();
rollback;
