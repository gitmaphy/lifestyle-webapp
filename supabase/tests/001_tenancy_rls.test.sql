-- Session 002: tenancy isolation and company access rules (ADR-001, ADR-005).
-- Allowed and denied access for super admin, owner, staff, member and anon.
begin;
create extension if not exists pgtap with schema extensions;
select plan(48);

-- Fixed ids: test-only placeholders.
-- a..01 super admin · a..02 owner A · a..03 staff A · a..04 member A · a..05 owner B · a..06 / a..07 new users
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'pgtap-super-admin@example.test'),
  ('a0000000-0000-0000-0000-000000000002', 'pgtap-owner-a@example.test'),
  ('a0000000-0000-0000-0000-000000000003', 'pgtap-staff-a@example.test'),
  ('a0000000-0000-0000-0000-000000000004', 'pgtap-member-a@example.test'),
  ('a0000000-0000-0000-0000-000000000005', 'pgtap-owner-b@example.test'),
  ('a0000000-0000-0000-0000-000000000006', 'pgtap-new-user-1@example.test'),
  ('a0000000-0000-0000-0000-000000000007', 'pgtap-new-user-2@example.test');

insert into public.platform_admins (user_id) values ('a0000000-0000-0000-0000-000000000001');

insert into public.organizations (id, slug, name, max_users) values
  ('b0000000-0000-0000-0000-00000000000a', 'pgtap-club-a', 'Club A', 4),
  ('b0000000-0000-0000-0000-00000000000b', 'pgtap-club-b', 'Club B', null);

insert into public.org_members (org_id, user_id, role) values
  ('b0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'owner'),
  ('b0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'staff'),
  ('b0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'member'),
  ('b0000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-000000000005', 'owner');

insert into public.org_features (org_id, facility_type, enabled) values
  ('b0000000-0000-0000-0000-00000000000a', 'tennis', true),
  ('b0000000-0000-0000-0000-00000000000a', 'gym', false);

-- Act as a signed-in user. aal2 = MFA-verified session.
create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

-- Rows changed by a statement (RLS silently filters updates instead of raising).
create function pg_temp.affected(p_sql text) returns integer
language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end;
$$;

select ok(exists (select 1 from public.profiles where id = 'a0000000-0000-0000-0000-000000000001'),
  'a profile row is created for every new auth user');

------------------------------------------------------------------ owner of Club A
select pg_temp.act_as('a0000000-0000-0000-0000-000000000002');

select is((select count(*)::int from public.organizations), 1, 'owner A sees only their own company');
select is((select count(*)::int from public.org_members where org_id = 'b0000000-0000-0000-0000-00000000000b'),
  0, 'owner A cannot see Club B users');
select is((select count(*)::int from public.org_members where org_id = 'b0000000-0000-0000-0000-00000000000a'),
  3, 'owner A sees all Club A users');
select throws_ok(
  $$insert into public.org_members (org_id, user_id, role) values
    ('b0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000006', 'member')$$,
  '42501', null, 'owner cannot add a user to their company (super admin only)');
select is(
  pg_temp.affected($q$update public.org_members set role = 'member'
     where user_id = 'a0000000-0000-0000-0000-000000000003'$q$),
  0, 'owner cannot change a user role');
select is(
  pg_temp.affected($q$update public.org_members set status = 'inactive'
     where user_id = 'a0000000-0000-0000-0000-000000000004'$q$),
  0, 'owner cannot deactivate a user');
select is(
  pg_temp.affected($q$update public.organizations set max_users = 100$q$),
  0, 'owner cannot change max_users');
select is(
  pg_temp.affected($q$update public.organizations set status = 'active', paid_until = '2099-01-01'$q$),
  0, 'owner cannot change status or paid_until');
select throws_ok(
  $$insert into public.org_features (org_id, facility_type) values
    ('b0000000-0000-0000-0000-00000000000a', 'pickleball')$$,
  '42501', null, 'owner cannot enable a feature');
select is(
  pg_temp.affected($q$update public.org_features set enabled = true$q$),
  0, 'owner cannot toggle features');
select ok(public.org_feature_enabled('b0000000-0000-0000-0000-00000000000a', 'tennis'), 'tennis is enabled for Club A');
select ok(not public.org_feature_enabled('b0000000-0000-0000-0000-00000000000a', 'gym'), 'gym is disabled for Club A');
select ok(not public.org_feature_enabled('b0000000-0000-0000-0000-00000000000a', 'pickleball'),
  'pickleball was never assigned to Club A');
select is((select count(*)::int from public.facility_types), 3, 'signed-in users can read the feature catalogue');
select throws_ok(
  $$insert into public.facility_types (key, name) values ('padel', 'Padel')$$,
  '42501', null, 'owner cannot add facility types');
select ok(not public.is_super_admin(), 'owner is not a super admin');
reset role;

------------------------------------------------------------------ member of Club A
select pg_temp.act_as('a0000000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.org_members), 1, 'member sees only their own membership row');
select is((select count(*)::int from public.organizations), 0,
  'member cannot read the company row (billing and limit fields stay private)');
select is((select count(*)::int from public.org_features), 0, 'member cannot read org_features directly');
select is((select count(*)::int from public.my_orgs()), 1, 'my_orgs lists the member''s company');
select is((select enabled_features from public.my_orgs()), array['tennis']::text[],
  'my_orgs exposes only enabled features (gym disabled, pickleball never assigned)');
select is((select role::text from public.my_orgs()), 'member', 'my_orgs reports the caller''s role');
select is((select count(*)::int from public.profiles where id = 'a0000000-0000-0000-0000-000000000002'),
  0, 'member cannot read another user profile');
select is(
  pg_temp.affected($q$update public.profiles set full_name = 'Member 1'
     where id = 'a0000000-0000-0000-0000-000000000004'$q$),
  1, 'member can update their own profile');
reset role;

------------------------------------------------------------------ staff of Club A
select pg_temp.act_as('a0000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.profiles where id = 'a0000000-0000-0000-0000-000000000004'),
  1, 'staff can read profiles of their company users');
select is((select count(*)::int from public.profiles where id = 'a0000000-0000-0000-0000-000000000005'),
  0, 'staff cannot read profiles of another company');
reset role;

------------------------------------------------------------------ owner of Club B probing Club A
select pg_temp.act_as('a0000000-0000-0000-0000-000000000005');
select ok(not public.org_is_active('b0000000-0000-0000-0000-00000000000a'),
  'another company cannot learn Club A''s status through org_is_active');
select ok(not public.org_feature_enabled('b0000000-0000-0000-0000-00000000000a', 'tennis'),
  'another company cannot learn Club A''s features through org_feature_enabled');
reset role;

------------------------------------------------------------------ super admin without MFA
select pg_temp.act_as('a0000000-0000-0000-0000-000000000001', 'aal1');
select ok(not public.is_super_admin(), 'super admin powers need an MFA-verified (aal2) session');
select throws_ok(
  $$insert into public.org_members (org_id, user_id, role) values
    ('b0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000006', 'member')$$,
  '42501', null, 'super admin without MFA cannot add users');
reset role;

------------------------------------------------------------------ super admin with MFA
select pg_temp.act_as('a0000000-0000-0000-0000-000000000001');
select ok(public.is_super_admin(), 'super admin with MFA is recognised');
select is((select count(*)::int from public.organizations where slug like 'pgtap-%'), 2,
  'super admin sees every company, including ones they are not a member of');
select lives_ok(
  $$insert into public.org_members (org_id, user_id, role) values
    ('b0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000006', 'member')$$,
  'super admin can add a user up to the limit (4 of 4)');
select throws_ok(
  $$insert into public.org_members (org_id, user_id, role) values
    ('b0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000007', 'member')$$,
  'P0001', 'This company has reached its limit of 4 users.', 'the 5th user is rejected by the database');
select lives_ok(
  $$update public.org_members set status = 'inactive'
    where org_id = 'b0000000-0000-0000-0000-00000000000a' and user_id = 'a0000000-0000-0000-0000-000000000006'$$,
  'deactivating a user frees a seat');
select lives_ok(
  $$insert into public.org_members (org_id, user_id, role) values
    ('b0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000007', 'member')$$,
  'the freed seat can be used');
select throws_ok(
  $$update public.org_members set status = 'active'
    where org_id = 'b0000000-0000-0000-0000-00000000000a' and user_id = 'a0000000-0000-0000-0000-000000000006'$$,
  'P0001', null, 'reactivating a user over the limit is rejected');
select lives_ok(
  $$update public.organizations set max_users = 2 where slug = 'pgtap-club-a'$$,
  'super admin can lower the limit below current usage');
select is((select count(*)::int from public.org_members
           where org_id = 'b0000000-0000-0000-0000-00000000000a' and status = 'active'),
  4, 'lowering the limit never removes users');
select lives_ok(
  $$insert into public.org_members (org_id, user_id, role) values
    ('b0000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-000000000006', 'member')$$,
  'a company with no limit (null) accepts users');
select lives_ok(
  $$update public.org_features set enabled = false
    where org_id = 'b0000000-0000-0000-0000-00000000000a' and facility_type = 'tennis'$$,
  'super admin can disable a feature');
select throws_ok(
  $$update public.organizations set timezone = 'Asia/Manilla' where slug = 'pgtap-club-b'$$,
  '22023', null, 'an unknown timezone is rejected');
select lives_ok(
  $$update public.organizations set status = 'suspended' where slug = 'pgtap-club-a'$$,
  'super admin can suspend a company');
reset role;

------------------------------------------------------------------ effects seen by owner A
select pg_temp.act_as('a0000000-0000-0000-0000-000000000002');
select ok(not public.org_feature_enabled('b0000000-0000-0000-0000-00000000000a', 'tennis')
          and (select count(*) from public.org_features where facility_type = 'tennis') = 1,
  'disabled feature is blocked but its row is kept (never deleted)');
select ok(not public.org_is_active('b0000000-0000-0000-0000-00000000000a')
          and (select count(*) from public.org_members) = 5,
  'suspended company reports inactive and keeps all its data');
reset role;

------------------------------------------------------------------ staff of Club A after changes
select pg_temp.act_as('a0000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.profiles where id = 'a0000000-0000-0000-0000-000000000006'),
  0, 'staff cannot read the profile of a user deactivated in their company');
reset role;

------------------------------------------------------------------ anonymous visitor
set local role anon;
select throws_ok($$select count(*) from public.organizations$$, '42501', null,
  'anonymous visitors cannot read companies');
reset role;

select * from finish();
rollback;
