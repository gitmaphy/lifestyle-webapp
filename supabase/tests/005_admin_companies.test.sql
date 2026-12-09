-- Session 006: super admin company RPCs. Allowed for the super admin (with MFA), denied for
-- everyone else; changes are audited; suspending or lowering limits never removes data.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email) values
  ('c5000000-0000-0000-0000-000000000001', 'companies-super@example.test'),
  ('c5000000-0000-0000-0000-000000000002', 'companies-owner@example.test'),
  ('c5000000-0000-0000-0000-000000000003', 'companies-member@example.test'),
  ('c5000000-0000-0000-0000-000000000004', 'companies-staff@example.test');
insert into public.platform_admins (user_id) values ('c5000000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name, max_users) values
  ('d5000000-0000-0000-0000-00000000000a', 'companies-club-a', 'Companies Club A', 5);
insert into public.org_members (org_id, user_id, role) values
  ('d5000000-0000-0000-0000-00000000000a', 'c5000000-0000-0000-0000-000000000002', 'owner'),
  ('d5000000-0000-0000-0000-00000000000a', 'c5000000-0000-0000-0000-000000000003', 'member'),
  ('d5000000-0000-0000-0000-00000000000a', 'c5000000-0000-0000-0000-000000000004', 'staff');

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ denied for everyone else
select pg_temp.act_as('c5000000-0000-0000-0000-000000000002');
select throws_ok($$select * from public.admin_list_companies()$$, '42501', null,
  'owner cannot list companies');
select throws_ok($$select public.admin_upsert_company(null, 'X', 'owner-made', 'Asia/Manila', 'PHP', 5, '{}')$$,
  '42501', null, 'owner cannot create a company');
select throws_ok($$select public.admin_set_org_features('d5000000-0000-0000-0000-00000000000a', '{gym}')$$,
  '42501', null, 'owner cannot change their company''s features');
select throws_ok($$select public.admin_set_max_users('d5000000-0000-0000-0000-00000000000a', 50)$$,
  '42501', null, 'owner cannot raise their company''s max users');
select throws_ok($$select public.admin_set_org_status('d5000000-0000-0000-0000-00000000000a', 'archived')$$,
  '42501', null, 'owner cannot change their company''s status');
select throws_ok($$select * from public.admin_list_timezones()$$, '42501', null,
  'owner cannot call the admin time zone list');
reset role;

select pg_temp.act_as('c5000000-0000-0000-0000-000000000004');
select throws_ok($$select public.admin_set_org_features('d5000000-0000-0000-0000-00000000000a', '{gym}')$$,
  '42501', null, 'staff cannot change features');
reset role;

select pg_temp.act_as('c5000000-0000-0000-0000-000000000003');
select throws_ok($$select public.admin_set_max_users('d5000000-0000-0000-0000-00000000000a', 50)$$,
  '42501', null, 'member cannot change max users');
reset role;

select pg_temp.act_as('c5000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$select * from public.admin_list_companies()$$, '42501', null,
  'super admin without MFA cannot list companies');
select throws_ok($$select public.admin_upsert_company(null, 'X', 'no-mfa-made', 'Asia/Manila', 'PHP', 5, '{}')$$,
  '42501', null, 'super admin without MFA cannot create a company');
reset role;

set local role anon;
select throws_ok($$select * from public.admin_list_companies()$$, '42501', null,
  'anonymous visitors cannot call the admin RPCs');
reset role;

------------------------------------------------------------------ super admin: create
select pg_temp.act_as('c5000000-0000-0000-0000-000000000001');
create temp table new_club on commit drop as
  select public.admin_upsert_company(null, '  Tennis Only Club ', 'tennis-only', 'Asia/Manila', 'PHP',
    10, '{tennis}') as id;
grant select on new_club to authenticated;

select is((select name from public.organizations where slug = 'tennis-only'), 'Tennis Only Club',
  'super admin creates a company (name trimmed)');
select is(
  (select enabled_features from public.admin_list_companies() where slug = 'tennis-only'),
  array['tennis'], 'the new company has only the chosen feature');
select is(
  (select count(*)::int from public.org_features f join new_club n on n.id = f.org_id),
  1, 'features left off are not given rows (nothing to hide yet)');
select is(
  (select count(*)::int from public.audit_log a join new_club n on n.id = a.org_id
   where a.entity = 'organizations' and a.action = 'insert'
     and a.actor_id = 'c5000000-0000-0000-0000-000000000001'),
  1, 'creating a company is audited with the super admin as actor');
select throws_ok($$select public.admin_upsert_company(null, 'Copy', 'tennis-only', 'Asia/Manila', 'PHP', null, '{}')$$,
  '23505', null, 'slugs are unique');
select throws_ok($$select public.admin_upsert_company(null, 'Bad slug', 'Bad Slug!', 'Asia/Manila', 'PHP', null, '{}')$$,
  '23514', null, 'slug format is checked by the database');
select throws_ok($$select public.admin_upsert_company(null, '   ', 'blank-name', 'Asia/Manila', 'PHP', null, '{}')$$,
  '22023', null, 'a blank name is rejected');
select throws_ok($$select public.admin_upsert_company(null, 'TZ', 'bad-tz', 'Mars/Base', 'PHP', null, '{}')$$,
  '22023', null, 'an unknown time zone is rejected');
select throws_ok($$select public.admin_upsert_company(null, 'Zero', 'zero-users', 'Asia/Manila', 'PHP', 0, '{}')$$,
  '23514', null, 'max users must be at least 1');
select throws_ok($$select public.admin_upsert_company(null, 'Feature', 'bad-feature', 'Asia/Manila', 'PHP', null, '{golf}')$$,
  '22023', null, 'an unknown feature is rejected');

------------------------------------------------------------------ super admin: edit
select public.admin_upsert_company((select id from new_club), 'Tennis Only Club', 'tennis-only',
  'Asia/Manila', 'PHP', 10, '{tennis,pickleball}');
select public.admin_set_org_features((select id from new_club), '{pickleball}');
select is(
  (select enabled_features from public.admin_list_companies() where slug = 'tennis-only'),
  array['pickleball'], 'turning a feature off hides it from the enabled list');
select ok(
  exists (select 1 from public.org_features f join new_club n on n.id = f.org_id
          where f.facility_type = 'tennis' and not f.enabled),
  'a feature turned off keeps its row (disabled, never deleted)');
select throws_ok($$select public.admin_upsert_company((select id from new_club), 'Tennis Only Club', 'renamed',
  'Asia/Manila', 'PHP', 10, '{}')$$, '22023', null, 'the slug cannot change after creation');
select throws_ok($$select public.admin_upsert_company((select id from new_club), 'Tennis Only Club', 'tennis-only',
  'Asia/Manila', 'USD', 10, '{}')$$, '22023', null, 'the currency cannot change after creation');

------------------------------------------------------------------ edit conflicts
create temp table seen on commit drop as
  select version from public.admin_list_companies() where slug = 'tennis-only';
grant select on seen to authenticated;
select lives_ok($$select public.admin_upsert_company((select id from new_club), 'Renamed Club', 'tennis-only',
  'Asia/Manila', 'PHP', 10, '{pickleball}', (select version from seen))$$,
  'a save with the current version succeeds');
-- now() is fixed inside one test transaction, so an older form is simulated with an older token.
select throws_ok($$select public.admin_upsert_company((select id from new_club), 'Stale Club', 'tennis-only',
  'Asia/Manila', 'PHP', 10, '{}', (select version - interval '1 second' from seen))$$,
  '40001', null, 'a save based on an older version is refused (no silent overwrite)');
select ok('Asia/Manila' in (select * from public.admin_list_timezones()),
  'the time zone list comes from the database and includes Asia/Manila');

------------------------------------------------------------------ max users and status
select public.admin_set_max_users('d5000000-0000-0000-0000-00000000000a', 2);
select is((select users_used from public.admin_list_companies() where slug = 'companies-club-a'), 3,
  'lowering max users below current use removes no one');
select throws_ok($$insert into public.org_members (org_id, user_id, role)
  values ('d5000000-0000-0000-0000-00000000000a', 'c5000000-0000-0000-0000-000000000001', 'admin')$$,
  'P0001', null, 'but new users are blocked above the limit');
select is(
  (select (before ->> 'max_users') || '→' || (after ->> 'max_users') from public.audit_log
   where org_id = 'd5000000-0000-0000-0000-00000000000a' and entity = 'organizations'
     and action = 'update' and 'max_users' = any (changed_fields)),
  '5→2', 'the max users change is audited with before and after');

select public.admin_set_org_status('d5000000-0000-0000-0000-00000000000a', 'suspended');
select is((select status from public.organizations where id = 'd5000000-0000-0000-0000-00000000000a'),
  'suspended'::public.org_status, 'super admin suspends a company');
select is((select count(*)::int from public.org_members where org_id = 'd5000000-0000-0000-0000-00000000000a'),
  3, 'suspending keeps every user');
select public.admin_set_org_status('d5000000-0000-0000-0000-00000000000a', 'active');
select is((select count(*)::int from public.audit_log
           where org_id = 'd5000000-0000-0000-0000-00000000000a' and entity = 'organizations'
             and action = 'update' and 'status' = any (changed_fields)),
  2, 'suspend and reactivate are both audited');
select throws_ok($$select public.admin_set_org_status('d5000000-0000-0000-0000-0000000000ff', 'archived')$$,
  'P0002', null, 'an unknown company is reported');
reset role;

select * from finish();
rollback;
