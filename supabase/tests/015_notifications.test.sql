-- Session 015: notifications. Own rows only, ids only, one per reservation, reminders once.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email) values
  ('c1500000-0000-0000-0000-000000000001', 'nt-staff@example.test'),
  ('c1500000-0000-0000-0000-000000000002', 'nt-member@example.test'),
  ('c1500000-0000-0000-0000-000000000003', 'nt-staff-b@example.test');
update public.profiles set full_name = 'Member One' where id = 'c1500000-0000-0000-0000-000000000002';
insert into public.organizations (id, slug, name, timezone) values
  ('d1500000-0000-0000-0000-00000000000a', 'nt-club-a', 'Notify Club A', 'Asia/Manila'),
  ('d1500000-0000-0000-0000-00000000000b', 'nt-club-b', 'Notify Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d1500000-0000-0000-0000-00000000000a', 'pickleball', true),
  ('d1500000-0000-0000-0000-00000000000b', 'pickleball', true);
insert into public.org_members (org_id, user_id, role) values
  ('d1500000-0000-0000-0000-00000000000a', 'c1500000-0000-0000-0000-000000000001', 'staff'),
  ('d1500000-0000-0000-0000-00000000000a', 'c1500000-0000-0000-0000-000000000002', 'member'),
  ('d1500000-0000-0000-0000-00000000000b', 'c1500000-0000-0000-0000-000000000003', 'staff');
insert into public.facilities (id, org_id, facility_type, name) values
  ('e1500000-0000-0000-0000-000000000001', 'd1500000-0000-0000-0000-00000000000a', 'pickleball', 'Hall');
insert into public.resources (id, org_id, facility_id, name) values
  ('f1500000-0000-0000-0000-000000000001', 'd1500000-0000-0000-0000-00000000000a', 'e1500000-0000-0000-0000-000000000001', 'Court 1'),
  ('f1500000-0000-0000-0000-000000000002', 'd1500000-0000-0000-0000-00000000000a', 'e1500000-0000-0000-0000-000000000001', 'Court 2');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'd1500000-0000-0000-0000-00000000000a', 'e1500000-0000-0000-0000-000000000001', d, '06:00', '22:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('d1500000-0000-0000-0000-00000000000a', 'e1500000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'member', 265),
  ('d1500000-0000-0000-0000-00000000000a', 'e1500000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'non_member', 400);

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
    'resource_id', 'f1500000-0000-0000-0000-00000000000' || p_court,
    'start', pg_temp.at(p_hour), 'end', pg_temp.at(p_hour + 1)));
$$;
create function pg_temp.day() returns date language sql stable as $$
  select (now() at time zone 'Asia/Manila')::date + 2;
$$;
grant execute on all functions in schema pg_temp to authenticated;

------------------------------------------------------------------ walk-ins
select pg_temp.act_as('c1500000-0000-0000-0000-000000000001');

-- ids used below: staff ...1, member ...2, staff of club B ...3
------------------------------------------------------------------ confirmed
select pg_temp.act_as('c1500000-0000-0000-0000-000000000002');
select public.create_booking_group('d1500000-0000-0000-0000-00000000000a', pg_temp.slot(1, 9) || pg_temp.slot(2, 9));
select is((select count(*)::int from public.get_my_notifications('d1500000-0000-0000-0000-00000000000a')), 1,
  'a two-slot reservation gives one notification');
select results_eq($$select kind::text, resource_name, slot_count from public.get_my_notifications()$$,
  $$values ('booking_confirmed', 'Court 1', 2)$$, 'it names the first court and the number of slots');
select is((select count(*)::int from public.get_my_notifications() where read_at is null), 1, 'new notifications are unread');
reset role;
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'notifications'
  and column_name not in ('id', 'org_id', 'user_id', 'kind', 'booking_group_id', 'booking_id', 'membership_id', 'club_session_id', 'created_at', 'read_at',
                          -- session 027: a due date and a day count for subscription reminders
                          'due_on', 'days_left')), 0,
  'notifications hold ids only (no names, courts, times or prices)');

------------------------------------------------------------------ own rows only
select pg_temp.act_as('c1500000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.notifications), 0, 'staff can''t read a member''s notifications');
select is((select count(*)::int from public.get_my_notifications()), 0, '… nor through the RPC');
select is(public.mark_notifications_read('d1500000-0000-0000-0000-00000000000a'), 0, 'staff can''t mark a member''s notifications read');
select throws_ok($$insert into public.notifications (org_id, user_id, kind, booking_id) select org_id, user_id, 'booking_reminder', id from public.bookings limit 1$$,
  '42501', null, 'nobody inserts notifications directly');
select throws_ok($$update public.notifications set read_at = now()$$, '42501', null, 'nobody updates notifications directly');

------------------------------------------------------------------ walk-in, staff cancel, staff move
select public.create_booking_group('d1500000-0000-0000-0000-00000000000a', pg_temp.slot(1, 15), null, 'Guest Player');
reset role;
select is((select count(*)::int from public.notifications where org_id = 'd1500000-0000-0000-0000-00000000000a'), 1,
  'walk-ins get no notifications');
select pg_temp.act_as('c1500000-0000-0000-0000-000000000001');
select public.cancel_booking((select b.id from public.bookings b where b.resource_id = 'f1500000-0000-0000-0000-000000000002' and b.status = 'confirmed' and b.user_id is not null));
select public.staff_move_booking((select b.id from public.bookings b where b.resource_id = 'f1500000-0000-0000-0000-000000000001' and b.status = 'confirmed' and b.user_id is not null),
  'f1500000-0000-0000-0000-000000000002', pg_temp.at(11), pg_temp.at(12));
select pg_temp.act_as('c1500000-0000-0000-0000-000000000002');
select results_eq($$select kind::text, resource_name, by_staff from public.get_my_notifications() order by kind$$,
  $$values ('booking_cancelled', 'Court 2', true), ('booking_confirmed', 'Court 1', false), ('booking_moved', 'Court 2', false)$$,
  'staff cancel and move tell the member (a move is one notification, not cancelled + confirmed)');
select is(public.mark_notifications_read('d1500000-0000-0000-0000-00000000000a', array[(select id from public.notifications where kind = 'booking_moved')]), 1,
  'members mark one notification read');
select is(public.mark_notifications_read('d1500000-0000-0000-0000-00000000000a'), 2, '… or all of them');

------------------------------------------------------------------ reminders (time travel)
reset role;
select is(private.send_booking_reminders(pg_temp.at(11) - interval '3 hours'), 0, 'no reminder more than 2 hours before');
select is(private.send_booking_reminders(pg_temp.at(11) - interval '90 minutes'), 1, 'a reminder within 2 hours of the start');
select is(private.send_booking_reminders(pg_temp.at(11) - interval '30 minutes'), 0, 'only one reminder per booking');
update public.bookings set created_at = pg_temp.at(11) - interval '1 hour' where status = 'confirmed' and user_id is not null;
delete from public.notifications where kind = 'booking_reminder';
select is(private.send_booking_reminders(pg_temp.at(11) - interval '30 minutes'), 0,
  'no reminder for a court booked at the last minute');
select is(private.send_booking_reminders(pg_temp.at(15) - interval '30 minutes'), 0, 'walk-ins get no reminder');

select * from finish();
rollback;
