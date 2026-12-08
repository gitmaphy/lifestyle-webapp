-- Session 005: the audit log records privileged changes, is append-only, and is readable only
-- by the super admin and the company's owner/admin.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email) values
  ('e0000000-0000-0000-0000-000000000001', 'audit-super@example.test'),
  ('e0000000-0000-0000-0000-000000000002', 'audit-owner-a@example.test'),
  ('e0000000-0000-0000-0000-000000000003', 'audit-staff-a@example.test'),
  ('e0000000-0000-0000-0000-000000000004', 'audit-member-a@example.test'),
  ('e0000000-0000-0000-0000-000000000005', 'audit-owner-b@example.test'),
  ('e0000000-0000-0000-0000-000000000006', 'audit-new@example.test'),
  ('e0000000-0000-0000-0000-000000000007', 'audit-coach@example.test');
insert into public.platform_admins (user_id) values ('e0000000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name, max_users) values
  ('f0000000-0000-0000-0000-00000000000a', 'audit-club-a', 'Audit Club A', 10),
  ('f0000000-0000-0000-0000-00000000000b', 'audit-club-b', 'Audit Club B', 10);
insert into public.org_members (org_id, user_id, role) values
  ('f0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000002', 'owner'),
  ('f0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000003', 'staff'),
  ('f0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000004', 'member'),
  ('f0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000006', 'staff'),
  ('f0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000007', 'coach'),
  ('f0000000-0000-0000-0000-00000000000b', 'e0000000-0000-0000-0000-000000000005', 'owner');

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

create function pg_temp.audit_count(p_org uuid, p_entity text, p_action text) returns integer
language sql as $$
  select count(*)::int from public.audit_log
  where org_id = p_org and entity = p_entity and action = p_action;
$$;

------------------------------------------------------------------ setup was recorded
select is(pg_temp.audit_count('f0000000-0000-0000-0000-00000000000a', 'organizations', 'insert'), 1,
  'creating a company writes one audit row');
select is(pg_temp.audit_count('f0000000-0000-0000-0000-00000000000a', 'org_members', 'insert'), 5,
  'adding each user writes one audit row');
select is(pg_temp.audit_count('f0000000-0000-0000-0000-00000000000a', 'organizations', 'update'), 0,
  'the seat counter bump when users are added is not recorded as a company change');
select is(
  (select entity_id from public.audit_log
   where entity = 'org_members' and after ->> 'user_id' = 'e0000000-0000-0000-0000-000000000004'),
  'f0000000-0000-0000-0000-00000000000a:e0000000-0000-0000-0000-000000000004',
  'entity_id is the row key (company:user)');

------------------------------------------------------------------ super admin changes
select pg_temp.act_as('e0000000-0000-0000-0000-000000000001');
update public.organizations set max_users = 25 where id = 'f0000000-0000-0000-0000-00000000000a';
insert into public.org_features (org_id, facility_type, enabled)
  values ('f0000000-0000-0000-0000-00000000000a', 'tennis', true);
update public.org_features set enabled = false
  where org_id = 'f0000000-0000-0000-0000-00000000000a' and facility_type = 'tennis';
update public.org_members set role = 'admin'
  where org_id = 'f0000000-0000-0000-0000-00000000000a' and user_id = 'e0000000-0000-0000-0000-000000000003';
select public.log_support_view('f0000000-0000-0000-0000-00000000000b');
select public.log_support_view('f0000000-0000-0000-0000-00000000000b'); -- reload: skipped
select public.log_support_view('f0000000-0000-0000-0000-00000000000a', 'Owner asked for help with features');
delete from public.org_features
  where org_id = 'f0000000-0000-0000-0000-00000000000a' and facility_type = 'tennis';
reset role;

select is(pg_temp.audit_count('f0000000-0000-0000-0000-00000000000a', 'organizations', 'update'), 1,
  'changing max_users writes exactly one audit row');
select results_eq(
  $$select actor_id, changed_fields, (before ->> 'max_users')::int, (after ->> 'max_users')::int
    from public.audit_log
    where org_id = 'f0000000-0000-0000-0000-00000000000a' and entity = 'organizations' and action = 'update'$$,
  $$values ('e0000000-0000-0000-0000-000000000001'::uuid, array['max_users'], 10, 25)$$,
  'the row names the super admin, the changed field, and the old and new values');
select is(
  (select changed_fields from public.audit_log
   where entity = 'org_features' and action = 'update' and org_id = 'f0000000-0000-0000-0000-00000000000a'),
  array['enabled'],
  'disabling a feature is recorded');
select is(
  (select array[before ->> 'role', after ->> 'role'] from public.audit_log
   where entity = 'org_members' and action = 'update' and org_id = 'f0000000-0000-0000-0000-00000000000a'),
  array['staff', 'admin'],
  'a role change records the old and new role');
select is(
  (select count(*)::int from public.audit_log
   where action = 'support_view' and org_id = 'f0000000-0000-0000-0000-00000000000b'
     and actor_id = 'e0000000-0000-0000-0000-000000000001'),
  1, 'a support view is recorded once per visit with the super admin as actor (reloads skipped)');
select is(
  (select after ->> 'reason' from public.audit_log
   where action = 'support_view' and org_id = 'f0000000-0000-0000-0000-00000000000a'),
  'Owner asked for help with features', 'the reason for a support view is kept');
select ok(
  (select before ->> 'facility_type' = 'tennis' and after is null from public.audit_log
   where entity = 'org_features' and action = 'delete' and org_id = 'f0000000-0000-0000-0000-00000000000a'),
  'a delete keeps the old row and has no new row');

------------------------------------------------------------------ who can read
select pg_temp.act_as('e0000000-0000-0000-0000-000000000002');
select ok((select count(*) from public.audit_log where org_id = 'f0000000-0000-0000-0000-00000000000a') > 0,
  'owner reads their own company''s audit rows');
select is((select count(*)::int from public.audit_log where org_id = 'f0000000-0000-0000-0000-00000000000b'),
  0, 'owner cannot read another company''s audit rows');
select is((select count(*)::int from public.audit_log where org_id is distinct from 'f0000000-0000-0000-0000-00000000000a'),
  0, 'owner sees nothing outside their company');
select throws_ok($$select public.log_support_view('f0000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'an owner cannot log a support view');
reset role;

select pg_temp.act_as('e0000000-0000-0000-0000-000000000003');
select ok((select count(*) from public.audit_log) > 0,
  'a user promoted to admin can read their company''s audit rows');
reset role;

select pg_temp.act_as('e0000000-0000-0000-0000-000000000006');
select is((select count(*)::int from public.audit_log), 0, 'front-desk staff cannot read the audit log');
reset role;

select pg_temp.act_as('e0000000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.audit_log), 0, 'members cannot read the audit log');
reset role;

select pg_temp.act_as('e0000000-0000-0000-0000-000000000007');
select is((select count(*)::int from public.audit_log), 0, 'coaches cannot read the audit log');
reset role;

select pg_temp.act_as('e0000000-0000-0000-0000-000000000001', 'aal1');
select is((select count(*)::int from public.audit_log), 0,
  'a super admin without MFA cannot read the audit log');
select throws_ok($$select public.log_support_view('f0000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'a super admin without MFA cannot log a support view');
reset role;

------------------------------------------------------------------ nobody can write or change it
select pg_temp.act_as('e0000000-0000-0000-0000-000000000001');
select throws_ok(
  $$insert into public.audit_log (action, entity) values ('insert', 'organizations')$$,
  '42501', null, 'even the super admin cannot insert audit rows directly');
select throws_ok($$update public.audit_log set entity = 'x'$$, '42501', null,
  'even the super admin cannot update audit rows');
select throws_ok($$delete from public.audit_log$$, '42501', null,
  'even the super admin cannot delete audit rows');
select throws_ok($$select public.log_support_view('00000000-0000-0000-0000-000000000000')$$,
  'P0002', null, 'a support view needs a real company');
reset role;

-- The table owner (and so the service role) is blocked by the append-only triggers.
select throws_ok($$update public.audit_log set entity = 'x' where org_id = 'f0000000-0000-0000-0000-00000000000a'$$,
  'P0001', 'audit_log is append-only', 'the database owner cannot update audit rows');
select throws_ok($$delete from public.audit_log where org_id = 'f0000000-0000-0000-0000-00000000000a'$$,
  'P0001', 'audit_log is append-only', 'the database owner cannot delete audit rows');

select throws_ok($$truncate public.audit_log$$, 'P0001', null, 'the audit log cannot be truncated');
select throws_ok($$truncate public.org_members cascade$$, 'P0001', null,
  'audited tables cannot be truncated (that would skip the audit trail)');
select throws_ok(
  $$update public.org_members set org_id = 'f0000000-0000-0000-0000-00000000000b'
    where user_id = 'e0000000-0000-0000-0000-000000000004'$$,
  '22023', null, 'a membership cannot be moved to another company');

-- Server code using the service role has no signed-in user; it names the acting admin instead.
select set_config('app.actor_id', 'e0000000-0000-0000-0000-000000000001', true);
update public.organizations set max_users = 30 where id = 'f0000000-0000-0000-0000-00000000000b';
select is(
  (select actor_id from public.audit_log
   where org_id = 'f0000000-0000-0000-0000-00000000000b' and entity = 'organizations' and action = 'update'),
  'e0000000-0000-0000-0000-000000000001'::uuid,
  'changes made by server code are attributed to the admin it acts for');
select set_config('app.actor_id', '', true);

set local role anon;
select throws_ok($$select count(*) from public.audit_log$$, '42501', null,
  'anonymous visitors cannot read the audit log');
reset role;

select * from finish();
rollback;
