-- Session 016: plans and memberships. Owner/admin change, staff read, members read their own,
-- other clubs refused; member price needs an active membership; freeze/renew/cancel rules.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email) values
  ('c1600000-0000-0000-0000-000000000001', 'ms-owner@example.test'),
  ('c1600000-0000-0000-0000-000000000002', 'ms-staff@example.test'),
  ('c1600000-0000-0000-0000-000000000003', 'ms-member@example.test'),
  ('c1600000-0000-0000-0000-000000000004', 'ms-member2@example.test'),
  ('c1600000-0000-0000-0000-000000000005', 'ms-owner-b@example.test');
insert into public.organizations (id, slug, name, timezone) values
  ('d1600000-0000-0000-0000-00000000000a', 'ms-club-a', 'Plan Club A', 'Asia/Manila'),
  ('d1600000-0000-0000-0000-00000000000b', 'ms-club-b', 'Plan Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d1600000-0000-0000-0000-00000000000a', 'tennis', true),
  ('d1600000-0000-0000-0000-00000000000a', 'gym', false);
insert into public.org_members (org_id, user_id, role) values
  ('d1600000-0000-0000-0000-00000000000a', 'c1600000-0000-0000-0000-000000000001', 'owner'),
  ('d1600000-0000-0000-0000-00000000000a', 'c1600000-0000-0000-0000-000000000002', 'staff'),
  ('d1600000-0000-0000-0000-00000000000a', 'c1600000-0000-0000-0000-000000000003', 'member'),
  ('d1600000-0000-0000-0000-00000000000a', 'c1600000-0000-0000-0000-000000000004', 'member'),
  ('d1600000-0000-0000-0000-00000000000b', 'c1600000-0000-0000-0000-000000000005', 'owner');
insert into public.facilities (id, org_id, facility_type, name) values
  ('e1600000-0000-0000-0000-000000000001', 'd1600000-0000-0000-0000-00000000000a', 'tennis', 'Courts');
insert into public.resources (id, org_id, facility_id, name) values
  ('f1600000-0000-0000-0000-000000000001', 'd1600000-0000-0000-0000-00000000000a', 'e1600000-0000-0000-0000-000000000001', 'Court 1');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'd1600000-0000-0000-0000-00000000000a', 'e1600000-0000-0000-0000-000000000001', d, '06:00', '22:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('d1600000-0000-0000-0000-00000000000a', 'e1600000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'member', 300),
  ('d1600000-0000-0000-0000-00000000000a', 'e1600000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'non_member', 500);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
create function pg_temp.today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Manila')::date;
$$;
create function pg_temp.quote(p_user uuid) returns numeric language sql stable as $$
  select public.quote_price('d1600000-0000-0000-0000-00000000000a', 'f1600000-0000-0000-0000-000000000001',
    tstzrange(((pg_temp.today() + 2) + time '09:00') at time zone 'Asia/Manila',
              ((pg_temp.today() + 2) + time '10:00') at time zone 'Asia/Manila'), p_user);
$$;
-- Old positional order, for readable tests.
create function pg_temp.save_plan(p_org uuid, p_id uuid, p_name text, p_kind public.membership_plan_kind,
  p_price numeric, p_visits int, p_days int, p_desc text, p_features jsonb) returns uuid language sql as $$
  select public.save_membership_plan(p_org, p_name, p_kind, p_price, p_features,
    p_plan_id => p_id, p_visits => p_visits, p_valid_days => p_days, p_description => p_desc);
$$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

------------------------------------------------------------------ plans
select pg_temp.act_as('c1600000-0000-0000-0000-000000000001');
select lives_ok($$insert into ids select 'monthly', pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', null,
  'Tennis monthly', 'monthly', 1500, null, null, 'All courts', '[{"facility_type":"tennis","free_hours":4}]')$$,
  'the owner adds a monthly plan');
select lives_ok($$insert into ids select 'punch', pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', null,
  '10 visits', 'punch_card', 2000, 10, 90, null, '[{"facility_type":"tennis","free_hours":0}]')$$,
  'the owner adds a punch card');
select is((select currency::text from public.membership_plans where id = (select id from ids where k = 'monthly')), 'PHP',
  'a plan uses the club currency');
select throws_ok($$select pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', null,
  'Gym', 'monthly', 900, null, null, null, '[{"facility_type":"gym"}]')$$,
  '22023', 'Plans can only include sports that are turned on for this club.', 'plans cover enabled sports only');
select throws_ok($$select pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', null,
  'Nothing', 'monthly', 900, null, null, null, '[]')$$,
  '22023', 'Choose at least one sport for this plan.', 'a plan covers at least one sport');
select throws_ok($$select pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', null,
  'Bad punch', 'punch_card', 900, null, null, null, '[{"facility_type":"tennis"}]')$$,
  '22023', 'Some plan details weren''t accepted. Check them and try again.', 'a punch card needs visits and days');
select throws_ok($$select pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', null,
  'Cheap', 'monthly', -1, null, null, null, '[{"facility_type":"tennis"}]')$$,
  '22023', 'Enter a price of 0 or more, with up to 2 decimals.', 'no negative prices');
select throws_ok($$select pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', (select id from ids where k = 'monthly'),
  'Tennis annual', 'annual', 1500, null, null, null, '[{"facility_type":"tennis"}]')$$,
  '22023', 'A plan''s type can''t change. Add a new plan instead.', 'the plan type is fixed');
select throws_ok($$insert into public.membership_plans (org_id, name, kind, price, currency) values ('d1600000-0000-0000-0000-00000000000a', 'x', 'monthly', 1, 'PHP')$$,
  '42501', null, 'no direct writes to plans');

select pg_temp.act_as('c1600000-0000-0000-0000-000000000002');
select throws_ok($$select pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', null,
  'Staff plan', 'monthly', 1, null, null, null, '[{"facility_type":"tennis"}]')$$,
  '42501', null, 'front desk can''t add plans');
select is((select count(*)::int from public.membership_plans where org_id = 'd1600000-0000-0000-0000-00000000000a'), 2,
  'front desk reads the club''s plans');

select pg_temp.act_as('c1600000-0000-0000-0000-000000000005');
select throws_ok($$select pg_temp.save_plan('d1600000-0000-0000-0000-00000000000a', null,
  'Other', 'monthly', 1, null, null, null, '[{"facility_type":"tennis"}]')$$,
  '42501', null, 'another club''s owner can''t add plans');
select is((select count(*)::int from public.membership_plans where org_id = 'd1600000-0000-0000-0000-00000000000a'), 0,
  'another club''s owner can''t read the plans');

------------------------------------------------------------------ member price
select pg_temp.act_as('c1600000-0000-0000-0000-000000000001');
select is(pg_temp.quote('c1600000-0000-0000-0000-000000000003'), 500.00::numeric, 'no membership: non-member price');

------------------------------------------------------------------ memberships
select pg_temp.act_as('c1600000-0000-0000-0000-000000000001');
select lives_ok($$insert into ids select 'm1', public.assign_membership('d1600000-0000-0000-0000-00000000000a',
  'c1600000-0000-0000-0000-000000000003', (select id from ids where k = 'monthly'), pg_temp.today())$$,
  'the owner sells a monthly plan');
select results_eq($$select ends_on, price, status::text from public.memberships where id = (select id from ids where k = 'm1')$$,
  $$select ((pg_temp.today() + interval '1 month')::date - 1), 1500.00::numeric, 'active'::text$$,
  'a month long, at the plan price');
select pg_temp.act_as('c1600000-0000-0000-0000-000000000001');
select is(pg_temp.quote('c1600000-0000-0000-0000-000000000003'), 300.00::numeric, 'active membership: member price');
select is(pg_temp.quote('c1600000-0000-0000-0000-000000000002'), 500.00::numeric, 'staff without a membership pay the non-member price');

select pg_temp.act_as('c1600000-0000-0000-0000-000000000001');
select throws_ok($$select public.assign_membership('d1600000-0000-0000-0000-00000000000a',
  'c1600000-0000-0000-0000-000000000003', (select id from ids where k = 'monthly'), pg_temp.today() + 3)$$,
  '23P01', 'This member already has a membership on some of these dates. Renew it, or cancel it first.',
  'one membership at a time');
select throws_ok($$select public.assign_membership('d1600000-0000-0000-0000-00000000000a',
  'c1600000-0000-0000-0000-000000000004', (select id from ids where k = 'monthly'), pg_temp.today() + 400)$$,
  '22023', 'Choose a start date from a month ago to a year ahead.', 'start date within limits');
select throws_ok($$select public.assign_membership('d1600000-0000-0000-0000-00000000000a',
  'c1600000-0000-0000-0000-000000000005', (select id from ids where k = 'monthly'), pg_temp.today())$$,
  'P0002', null, 'only people at the club can get a membership');
select lives_ok($$insert into ids select 'm2', public.renew_membership((select id from ids where k = 'm1'))$$, 'renew');
select is((select starts_on from public.memberships where id = (select id from ids where k = 'm2')),
  (select ends_on + 1 from public.memberships where id = (select id from ids where k = 'm1')),
  'the renewal starts the day after');

-- Freeze 5 days ago, then unfreeze: both memberships move 5 days later.
select lives_ok($$select public.freeze_membership((select id from ids where k = 'm1'))$$, 'freeze');
reset role;
update public.memberships set frozen_on = pg_temp.today() - 5 where id = (select id from ids where k = 'm1');
select pg_temp.act_as('c1600000-0000-0000-0000-000000000001');
select is(pg_temp.quote('c1600000-0000-0000-0000-000000000003'), 500.00::numeric, 'frozen: non-member price');
select pg_temp.act_as('c1600000-0000-0000-0000-000000000001');
select is(public.unfreeze_membership((select id from ids where k = 'm1')),
  ((pg_temp.today() + interval '1 month')::date - 1) + 5, 'unfreeze adds the frozen days');
select is((select starts_on from public.memberships where id = (select id from ids where k = 'm2')),
  ((pg_temp.today() + interval '1 month')::date - 1) + 6, 'the renewal moves too');
select throws_ok($$select public.freeze_membership((select id from ids where k = 'm2'))$$,
  '22023', 'Only a running membership can be frozen.', 'only a running membership can be frozen');

select lives_ok($$insert into ids select 'p1', public.assign_membership('d1600000-0000-0000-0000-00000000000a',
  'c1600000-0000-0000-0000-000000000004', (select id from ids where k = 'punch'), pg_temp.today())$$, 'sell a punch card');
select results_eq($$select ends_on, visits_left from public.memberships where id = (select id from ids where k = 'p1')$$,
  $$select pg_temp.today() + 89, 10$$, 'a punch card has its visits and 90 days');
select throws_ok($$select public.freeze_membership((select id from ids where k = 'p1'))$$,
  '22023', 'Only monthly and annual memberships can be frozen.', 'punch cards can''t be frozen');
select lives_ok($$select public.cancel_membership((select id from ids where k = 'p1'))$$, 'cancel');

------------------------------------------------------------------ who reads what
select pg_temp.act_as('c1600000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.memberships), 2, 'a member reads only their own memberships');
select pg_temp.act_as('c1600000-0000-0000-0000-000000000002');
select results_eq($$select state, plan_name from public.staff_list_members('d1600000-0000-0000-0000-00000000000a') where user_id = 'c1600000-0000-0000-0000-000000000003'$$,
  $$values ('active'::text, 'Tennis monthly'::text)$$, 'front desk sees each person''s current membership');
select pg_temp.act_as('c1600000-0000-0000-0000-000000000005');
select throws_ok($$select * from public.staff_list_members('d1600000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'another club can''t list the members');

select * from finish();
rollback;
