-- Session 012: get_booking_day gives the member grid for one club day without names.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('cd000000-0000-0000-0000-000000000002', 'day-owner@example.test'),
  ('cd000000-0000-0000-0000-000000000004', 'day-member@example.test'),
  ('cd000000-0000-0000-0000-000000000005', 'day-member2@example.test'),
  ('cd000000-0000-0000-0000-000000000006', 'day-outsider@example.test');
insert into public.organizations (id, slug, name, timezone) values
  ('dd000000-0000-0000-0000-00000000000a', 'day-club-a', 'Day Club A', 'Asia/Manila'),
  ('dd000000-0000-0000-0000-00000000000b', 'day-club-b', 'Day Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('dd000000-0000-0000-0000-00000000000a', 'pickleball', true);
insert into public.org_members (org_id, user_id, role) values
  ('dd000000-0000-0000-0000-00000000000a', 'cd000000-0000-0000-0000-000000000002', 'owner'),
  ('dd000000-0000-0000-0000-00000000000a', 'cd000000-0000-0000-0000-000000000004', 'member'),
  ('dd000000-0000-0000-0000-00000000000a', 'cd000000-0000-0000-0000-000000000005', 'member'),
  ('dd000000-0000-0000-0000-00000000000b', 'cd000000-0000-0000-0000-000000000006', 'owner');
insert into public.facilities (id, org_id, facility_type, name) values
  ('ed000000-0000-0000-0000-000000000001', 'dd000000-0000-0000-0000-00000000000a', 'pickleball', 'Hall');
insert into public.resources (id, org_id, facility_id, name) values
  ('fd000000-0000-0000-0000-000000000001', 'dd000000-0000-0000-0000-00000000000a', 'ed000000-0000-0000-0000-000000000001', 'Court 1'),
  ('fd000000-0000-0000-0000-000000000002', 'dd000000-0000-0000-0000-00000000000a', 'ed000000-0000-0000-0000-000000000001', 'Court 2');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'dd000000-0000-0000-0000-00000000000a', 'ed000000-0000-0000-0000-000000000001', d, '06:00', '10:00'
  from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('dd000000-0000-0000-0000-00000000000a', 'ed000000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '09:00', 'member', 265);
insert into public.resource_blocks (org_id, resource_id, during, reason) values
  ('dd000000-0000-0000-0000-00000000000a', 'fd000000-0000-0000-0000-000000000002',
   tstzrange((((now() at time zone 'Asia/Manila')::date + 2) + time '07:00') at time zone 'Asia/Manila',
             (((now() at time zone 'Asia/Manila')::date + 2) + time '08:00') at time zone 'Asia/Manila'), 'Repairs');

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
create function pg_temp.day(p_days int) returns date language sql stable as $$
  select (now() at time zone 'Asia/Manila')::date + p_days;
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('cd000000-0000-0000-0000-000000000005');
select lives_ok($$select public.create_booking_group('dd000000-0000-0000-0000-00000000000a',
  jsonb_build_array(jsonb_build_object('resource_id', 'fd000000-0000-0000-0000-000000000001',
    'start', (pg_temp.day(2) + time '06:00') at time zone 'Asia/Manila',
    'end', (pg_temp.day(2) + time '07:00') at time zone 'Asia/Manila')))$$, 'member 2 books Court 1 at 6:00');
reset role;

select pg_temp.act_as('cd000000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.get_booking_day('dd000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day(2))),
  8, 'four 1-hour slots for each of the two courts');
select is((select state from public.get_booking_day('dd000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day(2))
  where resource_name = 'Court 1' and starts_at = (pg_temp.day(2) + time '06:00') at time zone 'Asia/Manila'),
  'booked', 'someone else''s booking shows as booked');
select is((select state from public.get_booking_day('dd000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day(2))
  where resource_name = 'Court 2' and starts_at = (pg_temp.day(2) + time '07:00') at time zone 'Asia/Manila'),
  'blocked', 'maintenance shows as blocked');
select is((select price from public.get_booking_day('dd000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day(2))
  where resource_name = 'Court 2' and starts_at = (pg_temp.day(2) + time '08:00') at time zone 'Asia/Manila'),
  265.00::numeric, 'the price comes from the price rules');
select is((select state from public.get_booking_day('dd000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day(2))
  where resource_name = 'Court 2' and starts_at = (pg_temp.day(2) + time '09:00') at time zone 'Asia/Manila'),
  'unavailable', 'unpriced time can''t be booked');
select is((select count(*)::int from public.get_booking_day('dd000000-0000-0000-0000-00000000000a', 'pickleball', pg_temp.day(-1))
  where state <> 'past'), 0, 'yesterday is all past');
select is((select array_agg(p.parameter_name::text order by p.ordinal_position) from information_schema.parameters p
  join information_schema.routines r on r.specific_name = p.specific_name
  where r.routine_name = 'get_booking_day' and p.parameter_mode = 'OUT'),
  array['resource_id', 'resource_name', 'facility_id', 'facility_name', 'starts_at', 'ends_at', 'price', 'state'],
  'the grid never says who booked');
reset role;

update public.org_features set enabled = false where org_id = 'dd000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('cd000000-0000-0000-0000-000000000004');
select throws_ok($$select * from public.get_booking_day('dd000000-0000-0000-0000-00000000000a', 'pickleball', current_date)$$,
  '42501', null, 'a disabled feature has no grid');
reset role;
update public.org_features set enabled = true where org_id = 'dd000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('cd000000-0000-0000-0000-000000000006');
select throws_ok($$select * from public.get_booking_day('dd000000-0000-0000-0000-00000000000a', 'pickleball', current_date)$$,
  '42501', null, 'another club has no grid');
reset role;

select * from finish();
rollback;
