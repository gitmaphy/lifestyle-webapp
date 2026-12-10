-- Session 022: classes and open plays (ADR-025). Who schedules; capacity; waitlist order and
-- automatic promotion with a notification; leaving by the cut-off; court held; feature gate;
-- members never see other people's names.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email) values
  ('c2200000-0000-0000-0000-000000000001', 'cs-owner@example.test'),
  ('c2200000-0000-0000-0000-000000000002', 'cs-staff@example.test'),
  ('c2200000-0000-0000-0000-000000000003', 'cs-m1@example.test'),
  ('c2200000-0000-0000-0000-000000000004', 'cs-m2@example.test'),
  ('c2200000-0000-0000-0000-000000000005', 'cs-m3@example.test'),
  ('c2200000-0000-0000-0000-000000000006', 'cs-m4@example.test'),
  ('c2200000-0000-0000-0000-000000000007', 'cs-other@example.test');
insert into public.organizations (id, slug, name, timezone) values
  ('d2200000-0000-0000-0000-00000000000a', 'cs-club-a', 'Session Club A', 'Asia/Manila'),
  ('d2200000-0000-0000-0000-00000000000b', 'cs-club-b', 'Session Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d2200000-0000-0000-0000-00000000000a', 'pickleball', true);
insert into public.org_members (org_id, user_id, role) values
  ('d2200000-0000-0000-0000-00000000000a', 'c2200000-0000-0000-0000-000000000001', 'owner'),
  ('d2200000-0000-0000-0000-00000000000a', 'c2200000-0000-0000-0000-000000000002', 'staff'),
  ('d2200000-0000-0000-0000-00000000000a', 'c2200000-0000-0000-0000-000000000003', 'member'),
  ('d2200000-0000-0000-0000-00000000000a', 'c2200000-0000-0000-0000-000000000004', 'member'),
  ('d2200000-0000-0000-0000-00000000000a', 'c2200000-0000-0000-0000-000000000005', 'member'),
  ('d2200000-0000-0000-0000-00000000000a', 'c2200000-0000-0000-0000-000000000006', 'member'),
  ('d2200000-0000-0000-0000-00000000000b', 'c2200000-0000-0000-0000-000000000007', 'owner');
insert into public.org_settings (org_id, cancel_cutoff_hours) values ('d2200000-0000-0000-0000-00000000000a', 24)
  on conflict (org_id) do update set cancel_cutoff_hours = 24;
insert into public.facilities (id, org_id, facility_type, name) values
  ('e2200000-0000-0000-0000-000000000001', 'd2200000-0000-0000-0000-00000000000a', 'pickleball', 'Hall');
insert into public.resources (id, org_id, facility_id, name) values
  ('f2200000-0000-0000-0000-000000000001', 'd2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001', 'Court 1');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'd2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001', d, '06:00', '22:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('d2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'non_member', 300);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
create function pg_temp.at(p_days int, p_hour int) returns timestamptz language sql stable as $$
  select (((now() at time zone 'Asia/Manila')::date + p_days) + make_time(p_hour, 0, 0)) at time zone 'Asia/Manila';
$$;
create temp table ids (k text primary key, id uuid);
create function pg_temp.id(p_k text) returns uuid language sql stable as $$ select id from ids where k = p_k; $$;
grant all on ids to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

------------------------------------------------------------------ scheduling
select pg_temp.act_as('c2200000-0000-0000-0000-000000000002');
select throws_ok($$select public.staff_create_session('d2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001',
  'open_play', 'Open play', pg_temp.at(3, 9), pg_temp.at(3, 11), 2, 150)$$, '42501', null, 'front desk cannot schedule');
select pg_temp.act_as('c2200000-0000-0000-0000-000000000001');
select throws_ok($$select public.staff_create_session('d2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001',
  'open_play', 'Open play', pg_temp.at(3, 11), pg_temp.at(3, 9), 2, 150)$$, '22023', null, 'end must be after start');
select lives_ok($$insert into ids select 's', public.staff_create_session('d2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001',
  'open_play', 'Open play', pg_temp.at(3, 9), pg_temp.at(3, 11), 2, 150, 'f2200000-0000-0000-0000-000000000001', 'All levels')$$,
  'the owner schedules a 2-place open play on Court 1');
select is((select count(*)::int from public.resource_blocks where club_session_id = pg_temp.id('s')), 1, 'the court is held');
select lives_ok($$insert into ids select 'series', public.staff_create_session('d2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001',
  'class', 'Drills', pg_temp.at(1, 18), pg_temp.at(1, 19), 8, 0, null, null, 4)$$, 'a weekly class for 4 weeks');
select is((select count(*)::int from public.club_sessions where series_id = pg_temp.id('series')), 4, 'four sessions a week apart');
select throws_ok($$select public.staff_create_session('d2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001',
  'clinic', 'Clash', pg_temp.at(3, 10), pg_temp.at(3, 12), 4, 0, 'f2200000-0000-0000-0000-000000000001')$$,
  '23P01', null, 'a second session can''t take the held court');
select throws_ok($$delete from public.resource_blocks where club_session_id = pg_temp.id('s')$$,
  '22023', null, 'the hold can''t be removed from the blocks list');

------------------------------------------------------------------ members
select pg_temp.act_as('c2200000-0000-0000-0000-000000000003');
select throws_ok($$select public.create_booking_group('d2200000-0000-0000-0000-00000000000a',
  jsonb_build_array(jsonb_build_object('resource_id', 'f2200000-0000-0000-0000-000000000001', 'start', pg_temp.at(3, 9), 'end', pg_temp.at(3, 10))))$$,
  '22023', null, 'nobody can book the held court');
select is(public.join_session(pg_temp.id('s')), 'joined'::public.attendee_status, 'member 1 joins');
select throws_ok($$select public.join_session(pg_temp.id('s'))$$, '22023', null, 'and can''t join twice');
select pg_temp.act_as('c2200000-0000-0000-0000-000000000004');
select is(public.join_session(pg_temp.id('s')), 'joined'::public.attendee_status, 'member 2 takes the last place');
select pg_temp.act_as('c2200000-0000-0000-0000-000000000005');
select is(public.join_session(pg_temp.id('s')), 'waitlisted'::public.attendee_status, 'member 3 goes on the waitlist');
select pg_temp.act_as('c2200000-0000-0000-0000-000000000006');
select is(public.join_session(pg_temp.id('s')), 'waitlisted'::public.attendee_status, 'member 4 is second in line');
select results_eq($$select joined, waitlisted, my_status::text, my_place from public.get_sessions('d2200000-0000-0000-0000-00000000000a', current_date) where id = pg_temp.id('s')$$,
  $$values (2, 2, 'waitlisted'::text, 2)$$, 'counts and my place, no names');
select is((select count(*)::int from public.session_attendees), 1, 'a member reads only their own row');
select is((select count(*)::int from public.staff_session_attendees(pg_temp.id('s'))), 0, 'and no names through the staff list');

select pg_temp.act_as('c2200000-0000-0000-0000-000000000003');
select lives_ok($$select public.leave_session(pg_temp.id('s'))$$, 'member 1 leaves before the cut-off');
select pg_temp.act_as('c2200000-0000-0000-0000-000000000002');
select results_eq($$select full_name is not null, status::text from public.staff_session_attendees(pg_temp.id('s')) where status = 'joined' order by joined_at$$,
  $$values (true, 'joined'::text), (true, 'joined'::text)$$, 'staff see two coming');
select is((select status::text from public.session_attendees where user_id = 'c2200000-0000-0000-0000-000000000005' and session_id = pg_temp.id('s') and status <> 'cancelled'),
  'joined', 'the first in line moved in');
select pg_temp.act_as('c2200000-0000-0000-0000-000000000005');
select is((select kind::text || ' ' || resource_name from public.get_my_notifications()), 'waitlist_promoted Open play',
  'and was told');

-- Late leave: a session tomorrow morning is inside the 24 h cut-off.
select pg_temp.act_as('c2200000-0000-0000-0000-000000000001');
insert into ids select 'late', public.staff_create_session('d2200000-0000-0000-0000-00000000000a', 'e2200000-0000-0000-0000-000000000001',
  'clinic', 'Soon', now() + interval '2 hours', now() + interval '3 hours', 4, 0);
select pg_temp.act_as('c2200000-0000-0000-0000-000000000004');
select public.join_session(pg_temp.id('late'));
select throws_ok($$select public.leave_session(pg_temp.id('late'))$$, '22023', null, 'a place can''t be left after the cut-off');

------------------------------------------------------------------ cancel, other club, feature off
select pg_temp.act_as('c2200000-0000-0000-0000-000000000001');
select lives_ok($$select public.staff_cancel_session(pg_temp.id('s'))$$, 'the owner cancels the session');
select is((select count(*)::int from public.resource_blocks where club_session_id = pg_temp.id('s')), 0, 'and the court is free again');
select pg_temp.act_as('c2200000-0000-0000-0000-000000000007');
select is((select count(*)::int from public.club_sessions) + (select count(*)::int from public.session_attendees), 0,
  'another club sees nothing');
reset role;
update public.org_features set enabled = false where org_id = 'd2200000-0000-0000-0000-00000000000a';
select pg_temp.act_as('c2200000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.club_sessions), 0, 'turning the sport off hides its sessions');

select * from finish();
rollback;
