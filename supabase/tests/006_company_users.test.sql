-- Session 007 (updated by ADR-031): the super admin manages company users; owners have club-side
-- limits (see 029); the limit holds; reading company users needs a company role or a logged
-- support visit; service helpers are private.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email) values
  ('c6000000-0000-0000-0000-000000000001', 'users-super@example.test'),
  ('c6000000-0000-0000-0000-000000000002', 'users-owner@example.test'),
  ('c6000000-0000-0000-0000-000000000003', 'users-staff@example.test'),
  ('c6000000-0000-0000-0000-000000000004', 'users-member@example.test'),
  ('c6000000-0000-0000-0000-000000000005', 'users-new-1@example.test'),
  ('c6000000-0000-0000-0000-000000000006', 'users-new-2@example.test'),
  ('c6000000-0000-0000-0000-000000000007', 'users-owner-b@example.test');
insert into public.platform_admins (user_id) values ('c6000000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name, max_users) values
  ('d6000000-0000-0000-0000-00000000000a', 'users-club-a', 'Users Club A', 4),
  ('d6000000-0000-0000-0000-00000000000b', 'users-club-b', 'Users Club B', null);
insert into public.org_members (org_id, user_id, role) values
  ('d6000000-0000-0000-0000-00000000000a', 'c6000000-0000-0000-0000-000000000002', 'owner'),
  ('d6000000-0000-0000-0000-00000000000a', 'c6000000-0000-0000-0000-000000000003', 'staff'),
  ('d6000000-0000-0000-0000-00000000000a', 'c6000000-0000-0000-0000-000000000004', 'member'),
  ('d6000000-0000-0000-0000-00000000000b', 'c6000000-0000-0000-0000-000000000007', 'owner');
update public.profiles set full_name = 'Member 1' where id = 'c6000000-0000-0000-0000-000000000004';

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ owner: club-side limits (ADR-031)
select pg_temp.act_as('c6000000-0000-0000-0000-000000000002');
select throws_ok($$insert into public.org_members (org_id, user_id, role)
  values ('d6000000-0000-0000-0000-00000000000a', 'c6000000-0000-0000-0000-000000000005', 'staff')$$,
  '42501', null, 'owner cannot insert into org_members directly (regression)');
select throws_ok($$select public.admin_add_org_member('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000005', 'owner')$$, '42501', null,
  'owner cannot add another owner');
select throws_ok($$select public.admin_set_org_member_role('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000002', 'admin')$$, '42501', null, 'owner cannot change their own role');
select throws_ok($$select public.admin_set_org_member_status('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000002', 'inactive')$$, '42501', null,
  'owner cannot remove their own access');
select lives_ok($$select public.admin_check_can_add_org_member('d6000000-0000-0000-0000-00000000000a', 'member')$$,
  'owner can use the pre-check for their own club');
select is((select count(*)::int from public.org_users('d6000000-0000-0000-0000-00000000000a')), 3,
  'owner reads their company''s users');
select ok((select bool_and(email is null) from public.org_users('d6000000-0000-0000-0000-00000000000a')),
  'owner does not get email addresses');
select is((select users_used || '/' || max_users from public.org_user_usage('d6000000-0000-0000-0000-00000000000a')),
  '3/4', 'owner sees seats used and the limit');
select throws_ok($$select * from public.org_users('d6000000-0000-0000-0000-00000000000b')$$,
  '42501', null, 'owner cannot read another company''s users');
select throws_ok($$select public.service_find_user_id_by_email('users-new-1@example.test')$$,
  '42501', null, 'signed-in users cannot look up accounts by email');
select throws_ok($$select public.service_rate_limit_hit('x', 1, 60)$$,
  '42501', null, 'signed-in users cannot touch the rate limit');
reset role;

select pg_temp.act_as('c6000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.org_users('d6000000-0000-0000-0000-00000000000a')), 3,
  'staff read the company users list');
select throws_ok($$select * from public.org_user_usage('d6000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'staff do not see the user limit');
reset role;

select pg_temp.act_as('c6000000-0000-0000-0000-000000000004');
select throws_ok($$select * from public.org_users('d6000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'members cannot list the company''s users');
reset role;

------------------------------------------------------------------ super admin
select pg_temp.act_as('c6000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$select public.admin_add_org_member('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000005', 'staff')$$, '42501', null,
  'super admin without MFA cannot add users');
reset role;

select pg_temp.act_as('c6000000-0000-0000-0000-000000000001');
select throws_ok($$select * from public.org_users('d6000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'super admin needs a logged support visit to see company users');
select lives_ok($$select public.admin_add_org_member('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000005', 'coach', '  Coach 1 ')$$, 'super admin adds a user');
reset role;
select is((select full_name from public.profiles where id = 'c6000000-0000-0000-0000-000000000005'),
  'Coach 1', 'the name is filled in for a new person');
select pg_temp.act_as('c6000000-0000-0000-0000-000000000001');
select is(
  (select actor_id from public.audit_log
   where entity = 'org_members' and action = 'insert'
     and entity_id = 'd6000000-0000-0000-0000-00000000000a:c6000000-0000-0000-0000-000000000005'),
  'c6000000-0000-0000-0000-000000000001'::uuid, 'adding a user is audited with the super admin as actor');
select throws_ok($$select public.admin_add_org_member('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000005', 'coach')$$, '23505', null,
  'adding the same person twice is refused');
select throws_ok($$select public.admin_check_can_add_org_member('d6000000-0000-0000-0000-00000000000a')$$,
  'P0001', null, 'the pre-check reports a full company before any invite is sent');
select throws_ok($$select public.admin_add_org_member('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000006', 'member')$$, 'P0001', null,
  'the (N+1)th user is rejected by the limit');

select public.admin_set_org_member_status('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000004', 'inactive');
select lives_ok($$select public.admin_add_org_member('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000006', 'member')$$,
  'deactivating someone frees a seat');
select throws_ok($$select public.admin_set_org_member_status('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000004', 'active')$$, 'P0001', null,
  'reactivating above the limit is refused');
select public.admin_set_org_member_role('d6000000-0000-0000-0000-00000000000a',
  'c6000000-0000-0000-0000-000000000003', 'admin');
select is((select role from public.org_members where user_id = 'c6000000-0000-0000-0000-000000000003'),
  'admin'::public.org_role, 'super admin changes a role');

select public.log_support_view('d6000000-0000-0000-0000-00000000000a', 'Manage users');
select is((select email from public.org_users('d6000000-0000-0000-0000-00000000000a')
           where user_id = 'c6000000-0000-0000-0000-000000000004'),
  'users-member@example.test', 'during a support visit the super admin sees names and emails');
reset role;

------------------------------------------------------------------ service role helpers
set local role service_role;
select is(public.service_find_user_id_by_email('  USERS-NEW-1@example.test '),
  'c6000000-0000-0000-0000-000000000005'::uuid, 'service role finds an account by email (any case)');
select ok(public.service_rate_limit_hit('test-key', 2, 600) and public.service_rate_limit_hit('test-key', 2, 600),
  'calls within the limit are allowed');
select ok(not public.service_rate_limit_hit('test-key', 2, 600), 'the call over the limit is refused');
reset role;

select * from finish();
rollback;
