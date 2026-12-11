-- Session 014: staff calendar, walk-ins, move. Staff only; never across clubs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email) values
  ('cf000000-0000-0000-0000-000000000001', 'sc-staff@example.test'),
  ('cf000000-0000-0000-0000-000000000002', 'sc-member@example.test'),
  ('cf000000-0000-0000-0000-000000000003', 'sc-staff-b@example.test');
update public.profiles set full_name = 'Member One' where id = 'cf000000-0000-0000-0000-000000000002';
insert into public.organizations (id, slug, name, timezone) values
  ('df000000-0000-0000-0000-00000000000a', 'sc-club-a', 'Staff Club A', 'Asia/Manila'),
  ('df000000-0000-0000-0000-00000000000b', 'sc-club-b', 'Staff Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('df000000-0000-0000-0000-00000000000a', 'pickleball', true),
  ('df000000-0000-0000-0000-00000000000b', 'pickleball', true);
insert into public.org_members (org_id, user_id, role) values
  ('df000000-0000-0000-0000-00000000000a', 'cf000000-0000-0000-0000-000000000001', 'staff'),
  ('df000000-0000-0000-0000-00000000000a', 'cf000000-0000-0000-0000-000000000002', 'member'),
  ('df000000-0000-0000-0000-00000000000b', 'cf000000-0000-0000-0000-000000000003', 'staff');
insert into public.facilities (id, org_id, facility_type, name) values
  ('ef000000-0000-0000-0000-000000000001', 'df000000-0000-0000-0000-00000000000a', 'pickleball', 'Hall');
insert into public.resources (id, org_id, facility_id, name) values
  ('ff000000-0000-0000-0000-000000000001', 'df000000-0000-0000-0000-00000000000a', 'ef000000-0000-0000-0000-000000000001', 'Court 1'),
  ('ff000000-0000-0000-0000-000000000002', 'df000000-0000-0000-0000-00000000000a', 'ef000000-0000-0000-0000-000000000001', 'Court 2');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'df000000-0000-0000-0000-00000000000a', 'ef000000-0000-0000-0000-000000000001', d, '06:00', '22:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('df000000-0000-0000-0000-00000000000a', 'ef000000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'member', 265),
  ('df000000-0000-0000-0000-00000000000a', 'ef000000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'non_member', 400);

-- Session 016: the member price needs an active membership; every 'member' gets one.
insert into public.membership_plans (org_id, name, kind, price, currency)
  select distinct m.org_id, 'Test plan', 'annual'::public.membership_plan_kind, 0, 'PHP'
  from public.org_members m where m.role = 'member';
insert into public.memberships (org_id, user_id, plan_id, starts_on, ends_on, price, currency)
  select m.org_id, m.user_id, p.id, current_date - 30, current_date + 300, 0, 'PHP'
  from public.org_members m join public.membership_plans p on p.org_id = m.org_id and p.name = 'Test plan'
  where m.role = 'member';

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
create function pg_temp.at(p_hour int) returns timestamptz language sql stable as $$
  select (((now() at time zone 'Asia/Manila')::date + 2) + make_time(p_hour, 0, 0)) at time zone 'Asia/Manila';
$$;
create function pg_temp.slot(p_court int, p_hour int) returns jsonb language sql stable as $$
  select jsonb_build_array(jsonb_build_object(
    'resource_id', 'ff000000-0000-0000-0000-00000000000' || p_court,
    'start', pg_temp.at(p_hour), 'end', pg_temp.at(p_hour + 1)));
$$;
create function pg_temp.day() returns date language sql stable as $$
  select (now() at time zone 'Asia/Manila')::date + 2;
$$;
grant execute on all functions in schema pg_temp to authenticated;

------------------------------------------------------------------ walk-ins
select pg_temp.act_as('cf000000-0000-0000-0000-000000000001');
select lives_ok($$select public.create_booking_group('df000000-0000-0000-0000-00000000000a', pg_temp.slot(1, 9), null, 'Guest Player')$$,
  'staff book a walk-in by name');
select lives_ok($$select public.create_booking_group('df000000-0000-0000-0000-00000000000a', pg_temp.slot(1, 10), 'cf000000-0000-0000-0000-000000000002')$$,
  'staff book for a member');
select throws_ok($$select public.create_booking_group('df000000-0000-0000-0000-00000000000a', pg_temp.slot(2, 9), null, '   ')$$,
  '22023', 'Enter the walk-in''s name (up to 80 characters).', 'a walk-in needs a name');
select throws_ok($$select public.create_booking_group('df000000-0000-0000-0000-00000000000a', pg_temp.slot(2, 9), 'cf000000-0000-0000-0000-000000000002', 'Guest')$$,
  '22023', 'Book for a member or a walk-in, not both.', 'member or walk-in, not both');
select lives_ok($$select public.create_booking_group('df000000-0000-0000-0000-00000000000a', pg_temp.slot(2, 11) || pg_temp.slot(2, 12) || pg_temp.slot(2, 13), null, 'Group Guest')$$,
  'the member daily limit doesn''t apply to walk-ins');
reset role;
select is((select b.price from public.bookings b join public.booking_groups g on g.id = b.booking_group_id where g.guest_name = 'Guest Player'),
  400.00::numeric, 'walk-ins pay the non-member price from the price list');
select is((select b.user_id from public.bookings b join public.booking_groups g on g.id = b.booking_group_id where g.guest_name = 'Guest Player'),
  null, 'a walk-in booking has no account');

select pg_temp.act_as('cf000000-0000-0000-0000-000000000002');
select throws_ok($$select public.create_booking_group('df000000-0000-0000-0000-00000000000a', pg_temp.slot(2, 9), null, 'My Friend')$$,
  '42501', 'Only club staff can book walk-ins.', 'members can''t book walk-ins');
select is((select state from public.get_booking_day('df000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day())
  where resource_name = 'Court 1' and starts_at = pg_temp.at(9)), 'booked', 'members see a walk-in only as booked');

------------------------------------------------------------------ staff grid
select throws_ok($$select * from public.staff_get_booking_day('df000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day())$$,
  '42501', 'Not allowed.', 'members can''t open the staff grid');
select throws_ok($$select * from public.staff_find_members('df000000-0000-0000-0000-00000000000a', 'Member')$$,
  '42501', 'Not allowed.', 'members can''t search the member list');
reset role;
select pg_temp.act_as('cf000000-0000-0000-0000-000000000001');
select is((select format('%s|%s', booked_for, walk_in) from public.staff_get_booking_day('df000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day())
  where resource_name = 'Court 1' and starts_at = pg_temp.at(9)), 'Guest Player|t', 'staff see the walk-in''s name');
select is((select booked_for from public.staff_get_booking_day('df000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day())
  where resource_name = 'Court 1' and starts_at = pg_temp.at(10)), 'Member One', 'staff see the member''s name');
select is((select count(*)::int from public.staff_find_members('df000000-0000-0000-0000-00000000000a', 'one')), 1, 'staff find members by name');
select is((select count(*)::int from public.staff_find_members('df000000-0000-0000-0000-00000000000a', '%')), 0, 'search needs two characters, wildcards are literal');
reset role;

------------------------------------------------------------------ other club
select pg_temp.act_as('cf000000-0000-0000-0000-000000000003');
select throws_ok($$select * from public.staff_get_booking_day('df000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day())$$,
  '42501', 'Not allowed.', 'staff of another club can''t open the grid');
select throws_ok($$select public.staff_move_booking((select id from public.bookings limit 1), 'ff000000-0000-0000-0000-000000000002', pg_temp.at(15), pg_temp.at(16))$$,
  'P0002', 'Booking not found.', 'staff of another club can''t move bookings');
reset role;

------------------------------------------------------------------ move
select pg_temp.act_as('cf000000-0000-0000-0000-000000000001');
select lives_ok($$select public.staff_move_booking(
    (select b.id from public.bookings b join public.booking_groups g on g.id = b.booking_group_id where g.guest_name = 'Guest Player'),
    'ff000000-0000-0000-0000-000000000002', pg_temp.at(15), pg_temp.at(16))$$, 'staff move a booking to another court and time');
select is((select format('%s|%s', booked_for, state) from public.staff_get_booking_day('df000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day())
  where resource_name = 'Court 2' and starts_at = pg_temp.at(15)), 'Guest Player|booked', 'the guest moves with the booking');
select throws_ok($$select public.staff_move_booking(
    (select b.id from public.bookings b join public.booking_groups g on g.id = b.booking_group_id where g.user_id = 'cf000000-0000-0000-0000-000000000002'),
    'ff000000-0000-0000-0000-000000000002', pg_temp.at(15), pg_temp.at(16))$$,
  '23P01', 'Slot 1 was just booked by someone else.', 'moving onto a taken slot fails and changes nothing');
select is((select b.status::text from public.bookings b join public.booking_groups g on g.id = b.booking_group_id
  where g.user_id = 'cf000000-0000-0000-0000-000000000002'), 'confirmed', 'the original booking is kept');
reset role;

select * from finish();
rollback;
