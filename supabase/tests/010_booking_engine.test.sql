-- Session 011: booking engine. Bookings only through create_booking_group; the database
-- refuses double bookings, wrong prices and every rule break (ADR-002, ADR-015).
begin;
create extension if not exists pgtap with schema extensions;
select plan(49);

insert into auth.users (id, email) values
  ('cb000000-0000-0000-0000-000000000002', 'book-owner@example.test'),
  ('cb000000-0000-0000-0000-000000000003', 'book-staff@example.test'),
  ('cb000000-0000-0000-0000-000000000004', 'book-member@example.test'),
  ('cb000000-0000-0000-0000-000000000005', 'book-member2@example.test'),
  ('cb000000-0000-0000-0000-000000000006', 'book-outsider@example.test');
insert into public.organizations (id, slug, name, timezone) values
  ('db000000-0000-0000-0000-00000000000a', 'book-club-a', 'Book Club A', 'Asia/Manila'),
  ('db000000-0000-0000-0000-00000000000b', 'book-club-b', 'Book Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('db000000-0000-0000-0000-00000000000a', 'pickleball', true),
  ('db000000-0000-0000-0000-00000000000b', 'pickleball', true);
insert into public.org_members (org_id, user_id, role) values
  ('db000000-0000-0000-0000-00000000000a', 'cb000000-0000-0000-0000-000000000002', 'owner'),
  ('db000000-0000-0000-0000-00000000000a', 'cb000000-0000-0000-0000-000000000003', 'staff'),
  ('db000000-0000-0000-0000-00000000000a', 'cb000000-0000-0000-0000-000000000004', 'member'),
  ('db000000-0000-0000-0000-00000000000a', 'cb000000-0000-0000-0000-000000000005', 'member'),
  ('db000000-0000-0000-0000-00000000000b', 'cb000000-0000-0000-0000-000000000006', 'owner');
insert into public.facilities (id, org_id, facility_type, name) values
  ('eb000000-0000-0000-0000-000000000001', 'db000000-0000-0000-0000-00000000000a', 'pickleball', 'Hall');
insert into public.resources (id, org_id, facility_id, name) values
  ('fb000000-0000-0000-0000-000000000001', 'db000000-0000-0000-0000-00000000000a', 'eb000000-0000-0000-0000-000000000001', 'Court 1'),
  ('fb000000-0000-0000-0000-000000000002', 'db000000-0000-0000-0000-00000000000a', 'eb000000-0000-0000-0000-000000000001', 'Court 2');
-- Open 6:00–22:00 every day; members pay 200/hr from 6:00 to 21:00 (21:00–22:00 has no price).
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'db000000-0000-0000-0000-00000000000a', 'eb000000-0000-0000-0000-000000000001', d, '06:00', '22:00'
  from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('db000000-0000-0000-0000-00000000000a', 'eb000000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '21:00', 'member', 200);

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
-- A time on a club day, counted from today in Manila.
create function pg_temp.at(p_days int, p_time text) returns timestamptz language sql stable as $$
  select (((now() at time zone 'Asia/Manila')::date + p_days) + p_time::time) at time zone 'Asia/Manila';
$$;
create function pg_temp.item(p_court int, p_days int, p_start text, p_end text) returns jsonb
language sql stable as $$
  select jsonb_build_object('resource_id', 'fb000000-0000-0000-0000-00000000000' || p_court,
    'start', pg_temp.at(p_days, p_start), 'end', pg_temp.at(p_days, p_end));
$$;
create function pg_temp.book(p_items jsonb, p_user uuid default null) returns uuid language sql as $$
  select public.create_booking_group('db000000-0000-0000-0000-00000000000a', p_items, p_user);
$$;
grant execute on all functions in schema pg_temp to authenticated;

------------------------------------------------------------------ booking
select pg_temp.act_as('cb000000-0000-0000-0000-000000000004');
select lives_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 2, '09:00', '10:00')))$$,
  'a member books an open slot');
select is((select price from public.bookings where resource_id = 'fb000000-0000-0000-0000-000000000001'
  and lower(during) = pg_temp.at(2, '09:00')), 200.00::numeric, 'the price comes from the price rules');
select is((select status::text from public.bookings where lower(during) = pg_temp.at(2, '09:00')),
  'confirmed', 'pay at the club: confirmed straight away');
select is((select total from public.booking_groups), 200.00::numeric, 'the group total adds up');
select lives_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(2, 2, '06:00', '07:00')
  || '{"price": 1, "status": "cancelled", "user_id": "cb000000-0000-0000-0000-000000000005"}'))$$,
  'extra fields from the client are accepted but ignored');
select is((select format('%s %s %s', price, status, user_id) from public.bookings where lower(during) = pg_temp.at(2, '06:00')),
  '200.00 confirmed cb000000-0000-0000-0000-000000000004',
  'price, status and booker come from the database, not the client');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 3, '09:00', '10:00')), 'cb000000-0000-0000-0000-000000000005')$$,
  '42501', 'You can only book for yourself.', 'a member can''t book for someone else');
select throws_ok($$insert into public.bookings (org_id, booking_group_id, resource_id, user_id, during, status, price, currency, created_by)
  values ('db000000-0000-0000-0000-00000000000a', gen_random_uuid(), 'fb000000-0000-0000-0000-000000000001',
  'cb000000-0000-0000-0000-000000000004', tstzrange(pg_temp.at(5, '09:00'), pg_temp.at(5, '10:00')), 'confirmed', 0, 'PHP',
  'cb000000-0000-0000-0000-000000000004')$$, '42501', null, 'no direct inserts into bookings');

------------------------------------------------------------------ rules
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 3, '09:30', '10:30')))$$,
  '22023', 'Slot 1 doesn''t match the 60 minute slots.', 'times must match the slot grid');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 3, '05:00', '06:00')))$$,
  '22023', 'Slot 1: The club is closed for part of this time.', 'outside opening hours is refused');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 3, '21:00', '22:00')))$$,
  '22023', null, 'open time with no price can''t be booked');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, -1, '09:00', '10:00')))$$,
  '22023', 'Slot 1 has already started.', 'the past is refused');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 15, '09:00', '10:00')))$$,
  '22023', 'Slot 1 is more than 14 days ahead.', 'beyond the advance window is refused');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(2, 2, '13:00', '15:00')))$$,
  '22023', null, 'more than 2 hours on one day is refused');
select is((select count(*)::int from public.bookings), 2, 'nothing was inserted by the refused bookings');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 4, '09:00', '10:00'), pg_temp.item(1, 5, '09:00', '10:00')))$$,
  '22023', 'This club takes bookings for one day at a time.', 'multi-day is off by default');
select throws_ok($$select pg_temp.book('[]')$$, '22023', 'Choose between 1 and 20 slots.', 'an empty booking is refused');
reset role;

------------------------------------------------------------------ blocks
select pg_temp.act_as('cb000000-0000-0000-0000-000000000002');
select throws_ok($$insert into public.resource_blocks (org_id, resource_id, during, reason)
  values ('db000000-0000-0000-0000-00000000000a', 'fb000000-0000-0000-0000-000000000001',
  tstzrange(pg_temp.at(2, '08:00'), pg_temp.at(2, '12:00')), 'Repairs')$$,
  '23P01', 'This court has bookings at that time. Cancel them first.', 'a block can''t cover bookings');
select lives_ok($$insert into public.resource_blocks (org_id, resource_id, during, reason)
  values ('db000000-0000-0000-0000-00000000000a', 'fb000000-0000-0000-0000-000000000002',
  tstzrange(pg_temp.at(3, '10:00'), pg_temp.at(3, '12:00')), 'Repairs')$$, 'the owner blocks a free time');
reset role;
select throws_ok($$update public.resource_blocks set during = tstzrange(pg_temp.at(2, '05:00'), pg_temp.at(2, '07:00'))$$,
  '23P01', null, 'even the server can''t move a block over bookings');
select pg_temp.act_as('cb000000-0000-0000-0000-000000000004');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(2, 3, '11:00', '12:00')))$$,
  '22023', 'Slot 1 is blocked.', 'a blocked time can''t be booked');
reset role;

------------------------------------------------------------------ double booking and all-or-nothing
select pg_temp.act_as('cb000000-0000-0000-0000-000000000003');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 2, '09:00', '10:00')), 'cb000000-0000-0000-0000-000000000005')$$,
  '23P01', 'Slot 1 was just booked by someone else.', 'a taken slot can''t be booked again');
select lives_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 2, '10:00', '11:00')), 'cb000000-0000-0000-0000-000000000005')$$,
  'staff book for a member');
select is((select created_by::text from public.bookings where lower(during) = pg_temp.at(2, '10:00')),
  'cb000000-0000-0000-0000-000000000003', 'the booking records who made it');
reset role;
update public.org_settings set multi_day_enabled = true where org_id = 'db000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('cb000000-0000-0000-0000-000000000004');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 4, '09:00', '10:00'), pg_temp.item(1, 2, '10:00', '11:00')))$$,
  '23P01', 'Slot 2 was just booked by someone else.', 'one taken slot fails the whole group');
select is((select count(*)::int from public.bookings where lower(during) = pg_temp.at(4, '09:00')), 0,
  'nothing from the failed group was kept');
select lives_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 4, '09:00', '10:00'), pg_temp.item(2, 5, '18:00', '19:00')))$$,
  'a multi-day booking when the club allows it');
reset role;

------------------------------------------------------------------ privacy and availability
select pg_temp.act_as('cb000000-0000-0000-0000-000000000005');
select is((select count(*)::int from public.bookings where user_id = 'cb000000-0000-0000-0000-000000000004'), 0,
  'a member can''t read other members'' bookings');
select is((select count(*)::int from public.bookings), 1, 'a member reads their own bookings');
select is((select count(*)::int from public.get_availability('db000000-0000-0000-0000-00000000000a', 'pickleball',
  ((now() at time zone 'Asia/Manila')::date + 2))), 3, 'availability shows every taken slot that day');
select is((select array_agg(distinct status) from public.get_availability('db000000-0000-0000-0000-00000000000a', 'pickleball',
  ((now() at time zone 'Asia/Manila')::date + 3))), array['blocked'], 'blocks show as blocked');
select is((select array_agg(p.parameter_name::text order by p.ordinal_position) from information_schema.parameters p
  join information_schema.routines r on r.specific_name = p.specific_name
  where r.routine_name = 'get_availability' and p.parameter_mode = 'OUT'),
  array['resource_id', 'during', 'status'], 'availability never says who booked');
reset role;
select pg_temp.act_as('cb000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.bookings), 5, 'staff read all the club''s bookings');
reset role;
select pg_temp.act_as('cb000000-0000-0000-0000-000000000006');
select is((select count(*)::int from public.bookings), 0, 'another club reads nothing');
select throws_ok($$select * from public.get_availability('db000000-0000-0000-0000-00000000000a', 'pickleball', current_date)$$,
  '42501', null, 'another club can''t read availability');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 6, '09:00', '10:00')))$$,
  '42501', null, 'another club can''t book');
reset role;

------------------------------------------------------------------ cancelling
select pg_temp.act_as('cb000000-0000-0000-0000-000000000005');
select throws_ok(format('select public.cancel_booking(%L)', (select id from public.bookings where lower(during) = pg_temp.at(2, '09:00'))),
  'P0002', null, 'a member can''t cancel someone else''s booking');
reset role;
select pg_temp.act_as('cb000000-0000-0000-0000-000000000004');
select lives_ok(format('select public.cancel_booking(%L)', (select id from public.bookings where lower(during) = pg_temp.at(2, '09:00'))),
  'a member cancels before the cut-off');
select throws_ok(format('select public.cancel_booking(%L)', (select id from public.bookings where lower(during) = pg_temp.at(2, '09:00'))),
  '22023', 'This booking is already cancelled.', 'a cancelled booking can''t be cancelled twice');
reset role;
select pg_temp.act_as('cb000000-0000-0000-0000-000000000005');
select lives_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 2, '09:00', '10:00')))$$,
  'the cancelled slot is free again');
reset role;
update public.org_settings set cancel_cutoff_hours = 168 where org_id = 'db000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('cb000000-0000-0000-0000-000000000004');
select throws_ok(format('select public.cancel_booking(%L)', (select id from public.bookings where lower(during) = pg_temp.at(4, '09:00'))),
  '22023', 'It''s too late to cancel online. Contact the club.', 'members can''t cancel after the cut-off');
reset role;
select pg_temp.act_as('cb000000-0000-0000-0000-000000000003');
select lives_ok(format('select public.cancel_booking(%L)', (select id from public.bookings where lower(during) = pg_temp.at(4, '09:00'))),
  'staff can cancel after the cut-off');
reset role;

------------------------------------------------------------------ feature off, club suspended
update public.org_features set enabled = false where org_id = 'db000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('cb000000-0000-0000-0000-000000000004');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 6, '09:00', '10:00')))$$,
  '22023', 'Slot 1 is on a court that isn''t available.', 'a disabled feature can''t be booked');
select is((select count(*)::int from public.bookings), 0, 'bookings of a disabled feature are hidden');
reset role;
update public.org_features set enabled = true where org_id = 'db000000-0000-0000-0000-00000000000a';
update public.organizations set status = 'suspended' where id = 'db000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('cb000000-0000-0000-0000-000000000004');
select throws_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(1, 6, '09:00', '10:00')))$$,
  '42501', 'This club is temporarily unavailable.', 'a suspended club takes no bookings');
reset role;
update public.organizations set status = 'active' where id = 'db000000-0000-0000-0000-00000000000a';

------------------------------------------------------------------ expiry of unpaid holds
insert into public.booking_groups (id, org_id, user_id, created_by, total, currency) values
  ('0b000000-0000-0000-0000-000000000001', 'db000000-0000-0000-0000-00000000000a',
   'cb000000-0000-0000-0000-000000000005', 'cb000000-0000-0000-0000-000000000005', 200, 'PHP');
insert into public.bookings (org_id, booking_group_id, resource_id, user_id, during, status, price, currency, hold_expires_at, created_by)
  values ('db000000-0000-0000-0000-00000000000a', '0b000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-000000000002',
  'cb000000-0000-0000-0000-000000000005', tstzrange(pg_temp.at(7, '09:00'), pg_temp.at(7, '10:00')), 'pending', 200, 'PHP',
  now() - interval '1 minute', 'cb000000-0000-0000-0000-000000000005');
select is(private.expire_pending_bookings(), 1, 'an unpaid hold past its time expires');
select pg_temp.act_as('cb000000-0000-0000-0000-000000000004');
select lives_ok($$select pg_temp.book(jsonb_build_array(pg_temp.item(2, 7, '09:00', '10:00')))$$,
  'the expired slot is free again');
reset role;
select ok(exists (select 1 from cron.job where jobname = 'expire-pending-bookings' and schedule = '* * * * *'),
  'the expiry job runs every minute');
select ok((select count(*) from public.audit_log where entity = 'bookings') >= 8, 'bookings are audited');

select * from finish();
rollback;
