-- Session 020: gym check-in. Active membership with the gym, punch card uses a visit, once a
-- day, gym feature on, staff only, other clubs and other members see nothing.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('c2000000-0000-0000-0000-000000000001', 'ci-staff@example.test'),
  ('c2000000-0000-0000-0000-000000000002', 'ci-annual@example.test'),
  ('c2000000-0000-0000-0000-000000000003', 'ci-punch@example.test'),
  ('c2000000-0000-0000-0000-000000000004', 'ci-expired@example.test'),
  ('c2000000-0000-0000-0000-000000000005', 'ci-frozen@example.test'),
  ('c2000000-0000-0000-0000-000000000006', 'ci-tennis@example.test'),
  ('c2000000-0000-0000-0000-000000000007', 'ci-none@example.test'),
  ('c2000000-0000-0000-0000-000000000008', 'ci-other-owner@example.test');
insert into public.profiles (id, full_name) values ('c2000000-0000-0000-0000-000000000002', 'Member 1')
  on conflict (id) do update set full_name = 'Member 1';
insert into public.organizations (id, slug, name, timezone) values
  ('d2000000-0000-0000-0000-00000000000a', 'ci-club-a', 'Check-in Club A', 'Asia/Manila'),
  ('d2000000-0000-0000-0000-00000000000b', 'ci-club-b', 'Check-in Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d2000000-0000-0000-0000-00000000000a', 'gym', true),
  ('d2000000-0000-0000-0000-00000000000a', 'tennis', true),
  ('d2000000-0000-0000-0000-00000000000b', 'gym', true);
insert into public.org_members (org_id, user_id, role)
  select 'd2000000-0000-0000-0000-00000000000a', ('c2000000-0000-0000-0000-00000000000' || n)::uuid,
         case when n = 1 then 'staff' else 'member' end::public.org_role
  from generate_series(1, 7) n;
insert into public.org_members (org_id, user_id, role) values
  ('d2000000-0000-0000-0000-00000000000b', 'c2000000-0000-0000-0000-000000000008', 'owner');

create function pg_temp.today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Manila')::date;
$$;
insert into public.membership_plans (id, org_id, name, kind, price, currency) values
  ('92000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-00000000000a', 'Gym annual', 'annual', 9000, 'PHP'),
  ('92000000-0000-0000-0000-000000000003', 'd2000000-0000-0000-0000-00000000000a', 'Tennis annual', 'annual', 9000, 'PHP');
insert into public.membership_plans (id, org_id, name, kind, price, currency, visits, valid_days) values
  ('92000000-0000-0000-0000-000000000002', 'd2000000-0000-0000-0000-00000000000a', 'Gym 2 visits', 'punch_card', 500, 'PHP', 2, 30);
insert into public.membership_plan_features (plan_id, org_id, facility_type) values
  ('92000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-00000000000a', 'gym'),
  ('92000000-0000-0000-0000-000000000002', 'd2000000-0000-0000-0000-00000000000a', 'gym'),
  ('92000000-0000-0000-0000-000000000003', 'd2000000-0000-0000-0000-00000000000a', 'tennis');
insert into public.memberships (id, org_id, user_id, plan_id, starts_on, ends_on, price, currency, visits_left, status, frozen_on) values
  ('a2000000-0000-0000-0000-000000000002', 'd2000000-0000-0000-0000-00000000000a', 'c2000000-0000-0000-0000-000000000002',
   '92000000-0000-0000-0000-000000000001', pg_temp.today() - 5, pg_temp.today() + 360, 9000, 'PHP', null, 'active', null),
  ('a2000000-0000-0000-0000-000000000003', 'd2000000-0000-0000-0000-00000000000a', 'c2000000-0000-0000-0000-000000000003',
   '92000000-0000-0000-0000-000000000002', pg_temp.today() - 1, pg_temp.today() + 28, 500, 'PHP', 1, 'active', null),
  ('a2000000-0000-0000-0000-000000000004', 'd2000000-0000-0000-0000-00000000000a', 'c2000000-0000-0000-0000-000000000004',
   '92000000-0000-0000-0000-000000000001', pg_temp.today() - 400, pg_temp.today() - 36, 9000, 'PHP', null, 'active', null),
  ('a2000000-0000-0000-0000-000000000005', 'd2000000-0000-0000-0000-00000000000a', 'c2000000-0000-0000-0000-000000000005',
   '92000000-0000-0000-0000-000000000001', pg_temp.today() - 30, pg_temp.today() + 330, 9000, 'PHP', null, 'frozen', pg_temp.today() - 2),
  ('a2000000-0000-0000-0000-000000000006', 'd2000000-0000-0000-0000-00000000000a', 'c2000000-0000-0000-0000-000000000006',
   '92000000-0000-0000-0000-000000000003', pg_temp.today() - 30, pg_temp.today() + 330, 9000, 'PHP', null, 'active', null);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
create function pg_temp.reason(p_user int) returns text language sql stable as $$
  select reason from public.staff_check_in_status('d2000000-0000-0000-0000-00000000000a',
    ('c2000000-0000-0000-0000-00000000000' || p_user)::uuid);
$$;
create function pg_temp.check(p_user int) returns uuid language sql as $$
  select public.check_in('d2000000-0000-0000-0000-00000000000a', ('c2000000-0000-0000-0000-00000000000' || p_user)::uuid);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('c2000000-0000-0000-0000-000000000001');
select is(pg_temp.reason(2), null, 'an active gym membership can check in');
select results_eq($$select plan_name, visits_left from public.staff_check_in_status('d2000000-0000-0000-0000-00000000000a', 'c2000000-0000-0000-0000-000000000003')$$,
  $$values ('Gym 2 visits'::text, 1)$$, 'the card shows the plan and visits left');
select is(pg_temp.reason(4), 'expired', 'an expired membership is refused');
select is(pg_temp.reason(5), 'frozen', 'a frozen membership is refused');
select is(pg_temp.reason(6), 'no_gym', 'a plan without the gym is refused');
select is(pg_temp.reason(7), 'no_membership', 'no membership is refused');
select is(pg_temp.reason(8), 'not_member', 'someone from another club is refused');

select lives_ok($$select pg_temp.check(2)$$, 'front desk checks a member in');
select throws_ok($$select pg_temp.check(2)$$, '22023', null, 'only once a day');
select is(pg_temp.reason(2), 'already_today', 'the card says they already checked in');
select lives_ok($$select pg_temp.check(3)$$, 'a punch card checks in');
select is((select visits_left from public.memberships where id = 'a2000000-0000-0000-0000-000000000003'), 0,
  'and uses one visit');
select throws_ok($$select pg_temp.check(4)$$, '22023', null, 'an expired member cannot be checked in');
select throws_ok($$select pg_temp.check(6)$$, '22023', null, 'a tennis-only member cannot be checked in');
select is((select count(*)::int from public.staff_check_ins_today('d2000000-0000-0000-0000-00000000000a')), 2,
  'today''s list has both check-ins');
select is((select full_name from public.staff_check_ins_today('d2000000-0000-0000-0000-00000000000a')
           where user_id = 'c2000000-0000-0000-0000-000000000002'), 'Member 1', 'with names for the front desk');
select throws_ok($$insert into public.check_ins (org_id, user_id, membership_id, check_in_date, checked_in_by)
  values ('d2000000-0000-0000-0000-00000000000a', 'c2000000-0000-0000-0000-000000000005',
          'a2000000-0000-0000-0000-000000000005', current_date, 'c2000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'nobody inserts check-ins directly');

------------------------------------------------------------------ who
select pg_temp.act_as('c2000000-0000-0000-0000-000000000007');
select throws_ok($$select pg_temp.check(7)$$, '42501', null, 'a member cannot check anyone in');
select pg_temp.act_as('c2000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.check_ins), 1, 'a member sees only their own check-in');
select pg_temp.act_as('c2000000-0000-0000-0000-000000000008');
select throws_ok($$select pg_temp.check(2)$$, '42501', null, 'another club''s owner cannot check in our members');
select is((select count(*)::int from public.check_ins), 0, 'another club sees no check-ins');

------------------------------------------------------------------ gym turned off
reset role;
update public.org_features set enabled = false where org_id = 'd2000000-0000-0000-0000-00000000000a' and facility_type = 'gym';
select pg_temp.act_as('c2000000-0000-0000-0000-000000000001');
select throws_ok($$select pg_temp.check(5)$$, '42501', null, 'with the gym off nobody checks in');
select is((select count(*)::int from public.check_ins), 0, 'and check-ins are hidden, not deleted');
reset role;
select is((select count(*)::int from public.check_ins where org_id = 'd2000000-0000-0000-0000-00000000000a'), 2,
  'the rows are still there');

select * from finish();
rollback;
