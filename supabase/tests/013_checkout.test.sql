-- Session 013: live availability messages carry no names; My Bookings shows only your own.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('ce000000-0000-0000-0000-000000000004', 'co-member@example.test'),
  ('ce000000-0000-0000-0000-000000000005', 'co-member2@example.test'),
  ('ce000000-0000-0000-0000-000000000006', 'co-outsider@example.test');
insert into public.organizations (id, slug, name, timezone) values
  ('de000000-0000-0000-0000-00000000000a', 'co-club-a', 'Checkout Club A', 'Asia/Manila'),
  ('de000000-0000-0000-0000-00000000000b', 'co-club-b', 'Checkout Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('de000000-0000-0000-0000-00000000000a', 'pickleball', true);
insert into public.org_members (org_id, user_id, role) values
  ('de000000-0000-0000-0000-00000000000a', 'ce000000-0000-0000-0000-000000000004', 'member'),
  ('de000000-0000-0000-0000-00000000000a', 'ce000000-0000-0000-0000-000000000005', 'member'),
  ('de000000-0000-0000-0000-00000000000b', 'ce000000-0000-0000-0000-000000000006', 'owner');
insert into public.facilities (id, org_id, facility_type, name) values
  ('ee000000-0000-0000-0000-000000000001', 'de000000-0000-0000-0000-00000000000a', 'pickleball', 'Hall');
insert into public.resources (id, org_id, facility_id, name) values
  ('fe000000-0000-0000-0000-000000000001', 'de000000-0000-0000-0000-00000000000a', 'ee000000-0000-0000-0000-000000000001', 'Court 1');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'de000000-0000-0000-0000-00000000000a', 'ee000000-0000-0000-0000-000000000001', d, '06:00', '22:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('de000000-0000-0000-0000-00000000000a', 'ee000000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'member', 265);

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
create function pg_temp.slot(p_days int, p_hour int) returns jsonb language sql stable as $$
  select jsonb_build_array(jsonb_build_object('resource_id', 'fe000000-0000-0000-0000-000000000001',
    'start', (((now() at time zone 'Asia/Manila')::date + p_days) + make_time(p_hour, 0, 0)) at time zone 'Asia/Manila',
    'end', (((now() at time zone 'Asia/Manila')::date + p_days) + make_time(p_hour + 1, 0, 0)) at time zone 'Asia/Manila'));
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('ce000000-0000-0000-0000-000000000004');
select lives_ok($$select public.create_booking_group('de000000-0000-0000-0000-00000000000a', pg_temp.slot(3, 9))$$, 'member books');
reset role;
select pg_temp.act_as('ce000000-0000-0000-0000-000000000005');
select lives_ok($$select public.create_booking_group('de000000-0000-0000-0000-00000000000a', pg_temp.slot(3, 10))$$, 'member 2 books');
reset role;

------------------------------------------------------------------ live availability
select is((select count(*)::int from realtime.messages where topic = 'availability:de000000-0000-0000-0000-00000000000a'),
  2, 'each booking sends an availability message to the club topic');
select is((select count(*)::int from realtime.messages m
  where m.topic = 'availability:de000000-0000-0000-0000-00000000000a'
    and m.payload ? 'resource_id' and m.payload ? 'starts_at'
    and not (m.payload ?| array['user_id', 'price', 'status', 'created_by'])),
  2, 'the message says which court and time, never who');
select is((select bool_and(private) from realtime.messages where topic like 'availability:%'), true, 'the topic is private');
select pg_temp.act_as('ce000000-0000-0000-0000-000000000004');
select ok(public.can_read_availability_topic('availability:de000000-0000-0000-0000-00000000000a'), 'members may listen to their club');
select ok(not public.can_read_availability_topic('availability:not-a-uuid'), 'malformed topics are refused');
reset role;
select pg_temp.act_as('ce000000-0000-0000-0000-000000000006');
select ok(not public.can_read_availability_topic('availability:de000000-0000-0000-0000-00000000000a'), 'other clubs may not listen');
reset role;

------------------------------------------------------------------ my bookings
select pg_temp.act_as('ce000000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.get_my_bookings('de000000-0000-0000-0000-00000000000a')), 1, 'only my own bookings');
select is((select format('%s %s %s %s', resource_name, facility_name, price, can_cancel)
  from public.get_my_bookings('de000000-0000-0000-0000-00000000000a')), 'Court 1 Hall 265.00 t',
  'with court, facility, price and whether I can still cancel');
reset role;
update public.org_settings set cancel_cutoff_hours = 168 where org_id = 'de000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('ce000000-0000-0000-0000-000000000004');
select is((select can_cancel from public.get_my_bookings('de000000-0000-0000-0000-00000000000a')), false,
  'past the cut-off it can''t be cancelled online');
reset role;

select * from finish();
rollback;
