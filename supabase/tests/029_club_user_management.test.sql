-- ADR-031: club owners and admins manage their club's people (never owners, never themselves,
-- only while the club is active); the super admin sets limits for coaches, courts and areas,
-- and lesson types, enforced in the database.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email) values
  ('c2900000-0000-0000-0000-000000000001', 'cum-super@example.test'),
  ('c2900000-0000-0000-0000-000000000002', 'cum-owner@example.test'),
  ('c2900000-0000-0000-0000-000000000003', 'cum-admin@example.test'),
  ('c2900000-0000-0000-0000-000000000004', 'cum-staff@example.test'),
  ('c2900000-0000-0000-0000-000000000005', 'cum-member@example.test'),
  ('c2900000-0000-0000-0000-000000000006', 'cum-coach1@example.test'),
  ('c2900000-0000-0000-0000-000000000007', 'cum-coach2@example.test'),
  ('c2900000-0000-0000-0000-000000000008', 'cum-new1@example.test'),
  ('c2900000-0000-0000-0000-000000000009', 'cum-new2@example.test'),
  ('c2900000-0000-0000-0000-00000000000a', 'cum-new3@example.test'),
  ('c2900000-0000-0000-0000-00000000000b', 'cum-owner-b@example.test');
insert into public.platform_admins (user_id) values ('c2900000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name, max_users, max_coaches, max_courts, max_lesson_types) values
  ('d2900000-0000-0000-0000-00000000000a', 'cum-club-a', 'Limits Club A', 20, 1, 2, 1),
  ('d2900000-0000-0000-0000-00000000000b', 'cum-club-b', 'Limits Club B', null, null, null, null);
insert into public.org_features (org_id, facility_type, enabled) values
  ('d2900000-0000-0000-0000-00000000000a', 'tennis', true);
insert into public.org_members (org_id, user_id, role) values
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000002', 'owner'),
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000003', 'admin'),
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000004', 'staff'),
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000005', 'member'),
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000006', 'coach'),
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000007', 'coach'),
  ('d2900000-0000-0000-0000-00000000000b', 'c2900000-0000-0000-0000-00000000000b', 'owner');
insert into public.facilities (id, org_id, facility_type, name) values
  ('e2900000-0000-0000-0000-000000000001', 'd2900000-0000-0000-0000-00000000000a', 'tennis', 'Courts');

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal1') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ owner and admin manage people
select pg_temp.act_as('c2900000-0000-0000-0000-000000000002');
select lives_ok($$select public.admin_add_org_member('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-000000000008', 'staff', 'Staff 2')$$, 'owner adds front desk staff');
select is(
  (select actor_id from public.audit_log
   where entity = 'org_members' and action = 'insert'
     and entity_id = 'd2900000-0000-0000-0000-00000000000a:c2900000-0000-0000-0000-000000000008'),
  'c2900000-0000-0000-0000-000000000002'::uuid, 'the owner is recorded as the actor');
select lives_ok($$select public.admin_set_org_member_role('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-000000000004', 'admin')$$, 'owner makes front desk an admin');
select lives_ok($$select public.admin_set_org_member_status('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-000000000005', 'inactive')$$, 'owner removes a member''s access');
select throws_ok($$select public.admin_check_can_add_org_member('d2900000-0000-0000-0000-00000000000a', 'owner')$$,
  '42501', null, 'the pre-check refuses the owner role for the club side');
reset role;

select pg_temp.act_as('c2900000-0000-0000-0000-000000000003');
select lives_ok($$select public.admin_add_org_member('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-000000000009', 'member')$$, 'admin adds a member');
select throws_ok($$select public.admin_add_org_member('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-00000000000a', 'owner')$$, '42501', null, 'admin cannot add an owner');
select throws_ok($$select public.admin_set_org_member_role('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-000000000002', 'member')$$, '42501', null, 'admin cannot demote the owner');
select throws_ok($$select public.admin_set_org_member_status('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-000000000002', 'inactive')$$, '42501', null,
  'admin cannot remove the owner''s access');
select throws_ok($$select public.admin_set_org_member_role('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-000000000008', 'owner')$$, '42501', null, 'admin cannot make someone an owner');
reset role;

select pg_temp.act_as('c2900000-0000-0000-0000-000000000006');
select throws_ok($$select public.admin_add_org_member('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-00000000000a', 'member')$$, '42501', null, 'a coach cannot add people');
select throws_ok($$select * from public.org_limits('d2900000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'a coach cannot see the club''s limits');
reset role;

select pg_temp.act_as('c2900000-0000-0000-0000-00000000000b');
select throws_ok($$select public.admin_add_org_member('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-00000000000a', 'member')$$, '42501', null,
  'another club''s owner cannot add people here');
reset role;

update public.organizations set status = 'suspended' where id = 'd2900000-0000-0000-0000-00000000000a';
select pg_temp.act_as('c2900000-0000-0000-0000-000000000002');
select throws_ok($$select public.admin_add_org_member('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-00000000000a', 'member')$$, '42501', null,
  'a suspended club cannot add people');
reset role;
update public.organizations set status = 'active' where id = 'd2900000-0000-0000-0000-00000000000a';

select pg_temp.act_as('c2900000-0000-0000-0000-000000000001', 'aal2');
select lives_ok($$select public.admin_add_org_member('d2900000-0000-0000-0000-00000000000a',
  'c2900000-0000-0000-0000-00000000000a', 'owner')$$, 'the super admin still adds owners');
reset role;

------------------------------------------------------------------ limits
insert into public.coaches (org_id, user_id, display_name, facility_types) values
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000006', 'Coach 1', '{tennis}');
select throws_ok($$insert into public.coaches (org_id, user_id, display_name, facility_types) values
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000007', 'Coach 2', '{tennis}')$$,
  'P0001', 'This club has reached its limit of 1 coaches.', 'the coach over the limit is refused');
update public.coaches set active = false where user_id = 'c2900000-0000-0000-0000-000000000006';
select lives_ok($$insert into public.coaches (org_id, user_id, display_name, facility_types) values
  ('d2900000-0000-0000-0000-00000000000a', 'c2900000-0000-0000-0000-000000000007', 'Coach 2', '{tennis}')$$,
  'a paused coach frees a place');
select throws_ok($$update public.coaches set active = true where user_id = 'c2900000-0000-0000-0000-000000000006'$$,
  'P0001', null, 'bringing a coach back above the limit is refused');

insert into public.resources (org_id, facility_id, name) values
  ('d2900000-0000-0000-0000-00000000000a', 'e2900000-0000-0000-0000-000000000001', 'Court 1'),
  ('d2900000-0000-0000-0000-00000000000a', 'e2900000-0000-0000-0000-000000000001', 'Court 2');
select pg_temp.act_as('c2900000-0000-0000-0000-000000000002');
select throws_ok($$insert into public.resources (org_id, facility_id, name) values
  ('d2900000-0000-0000-0000-00000000000a', 'e2900000-0000-0000-0000-000000000001', 'Court 3')$$,
  'P0001', null, 'the owner cannot add a court over the limit');
select is((select used || '/' || max from public.org_limits('d2900000-0000-0000-0000-00000000000a') where kind = 'courts'),
  '2/2', 'the owner sees courts used and the limit');
select is((select count(*)::int from public.org_limits('d2900000-0000-0000-0000-00000000000a')), 4,
  'limits cover users, coaches, courts and lesson types');
reset role;

insert into public.lesson_types (org_id, facility_type, name, minutes, price, currency) values
  ('d2900000-0000-0000-0000-00000000000a', 'tennis', 'Private 1 hour', 60, 1000, 'PHP');
select throws_ok($$insert into public.lesson_types (org_id, facility_type, name, minutes, price, currency) values
  ('d2900000-0000-0000-0000-00000000000a', 'tennis', 'Group 1 hour', 60, 500, 'PHP')$$,
  'P0001', null, 'the lesson type over the limit is refused');

update public.organizations set max_courts = 1 where id = 'd2900000-0000-0000-0000-00000000000a';
select is((select count(*)::int from public.resources
           where org_id = 'd2900000-0000-0000-0000-00000000000a' and active), 2,
  'lowering a limit removes nothing');

select pg_temp.act_as('c2900000-0000-0000-0000-000000000001', 'aal2');
select is((select courts_used || '/' || max_courts from public.admin_list_companies()
           where id = 'd2900000-0000-0000-0000-00000000000a'),
  '2/1', 'the super admin sees usage above a lowered limit');
select lives_ok($$select public.admin_upsert_company('d2900000-0000-0000-0000-00000000000a', 'Limits Club A',
  'cum-club-a', 'Asia/Manila', 'PHP', 20, array['tennis'], null, 3, null, 2)$$,
  'the super admin sets the limits when editing the company');
reset role;
select is((select max_coaches || '/' || coalesce(max_courts::text, 'none') || '/' || max_lesson_types
           from public.organizations where id = 'd2900000-0000-0000-0000-00000000000a'),
  '3/none/2', 'the new limits are saved (empty = no limit)');

select * from finish();
rollback;
