-- Session 009: facilities, courts and blocks. Feature gate for company users, cross-company
-- denial, owner/admin writes only, attributes follow the type config, no overlapping blocks.
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

insert into auth.users (id, email) values
  ('c9000000-0000-0000-0000-000000000001', 'fac-super@example.test'),
  ('c9000000-0000-0000-0000-000000000002', 'fac-owner@example.test'),
  ('c9000000-0000-0000-0000-000000000003', 'fac-staff@example.test'),
  ('c9000000-0000-0000-0000-000000000004', 'fac-member@example.test'),
  ('c9000000-0000-0000-0000-000000000005', 'fac-owner-b@example.test');
insert into public.platform_admins (user_id) values ('c9000000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name) values
  ('d9000000-0000-0000-0000-00000000000a', 'fac-club-a', 'Facilities Club A'),
  ('d9000000-0000-0000-0000-00000000000b', 'fac-club-b', 'Facilities Club B');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d9000000-0000-0000-0000-00000000000a', 'pickleball', true),
  ('d9000000-0000-0000-0000-00000000000a', 'tennis', true),
  ('d9000000-0000-0000-0000-00000000000b', 'pickleball', true);
insert into public.org_members (org_id, user_id, role) values
  ('d9000000-0000-0000-0000-00000000000a', 'c9000000-0000-0000-0000-000000000002', 'owner'),
  ('d9000000-0000-0000-0000-00000000000a', 'c9000000-0000-0000-0000-000000000003', 'staff'),
  ('d9000000-0000-0000-0000-00000000000a', 'c9000000-0000-0000-0000-000000000004', 'member'),
  ('d9000000-0000-0000-0000-00000000000b', 'c9000000-0000-0000-0000-000000000005', 'owner');

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal1') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ owner creates
select pg_temp.act_as('c9000000-0000-0000-0000-000000000002');
select lives_ok($$insert into public.facilities (id, org_id, facility_type, name)
  values ('e9000000-0000-0000-0000-000000000001', 'd9000000-0000-0000-0000-00000000000a', 'pickleball', 'Pickleball Hall')$$,
  'owner creates a pickleball facility');
select lives_ok($$insert into public.resources (id, org_id, facility_id, name, attributes) values
  ('f9000000-0000-0000-0000-000000000001', 'd9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-000000000001', 'Court 1', '{"surface": "Sport tiles", "indoor": true}'),
  ('f9000000-0000-0000-0000-000000000002', 'd9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-000000000001', 'Court 2', '{}')$$,
  'owner adds courts');
select throws_ok($$insert into public.resources (org_id, facility_id, name, attributes) values
  ('d9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-000000000001', 'Court 3', '{"surface": "Lava"}')$$,
  '22023', null, 'a surface the type doesn''t offer is refused');
select throws_ok($$insert into public.resources (org_id, facility_id, name, attributes) values
  ('d9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-000000000001', 'Court 3', '{"colour": "red"}')$$,
  '22023', null, 'unknown attributes are refused');
select throws_ok($$insert into public.resources (org_id, facility_id, name) values
  ('d9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-000000000001', ' court 1 ')$$,
  '23505', null, 'two active courts can''t share a name');
select throws_ok($$insert into public.facilities (org_id, facility_type, name)
  values ('d9000000-0000-0000-0000-00000000000a', 'gym', 'Gym')$$,
  '42501', null, 'no facility for a feature the company doesn''t have');
select throws_ok($$insert into public.facilities (org_id, facility_type, name)
  values ('d9000000-0000-0000-0000-00000000000b', 'pickleball', 'Sneaky')$$,
  '42501', null, 'owner cannot create a facility in another company');
select throws_ok($$insert into public.resources (org_id, facility_id, name) values
  ('d9000000-0000-0000-0000-00000000000b', 'e9000000-0000-0000-0000-000000000001', 'Court X')$$,
  '23503', null, 'a court can''t claim another company (same company as its facility)');
select lives_ok($$insert into public.resource_blocks (org_id, resource_id, during, reason) values
  ('d9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-000000000001', '[2027-01-10 08:00+08,2027-01-10 12:00+08)', 'Resurfacing')$$,
  'owner blocks a court for maintenance');
select throws_ok($$insert into public.resource_blocks (org_id, resource_id, during, reason) values
  ('d9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-000000000001', '[2027-01-10 11:00+08,2027-01-10 13:00+08)', 'Overlap')$$,
  '23P01', null, 'overlapping blocks on one court are refused');
select lives_ok($$insert into public.resource_blocks (org_id, resource_id, during, reason) values
  ('d9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-000000000001', '[2027-01-10 12:00+08,2027-01-10 13:00+08)', 'Back to back')$$,
  'back-to-back blocks are fine');
select throws_ok($$insert into public.resource_blocks (org_id, resource_id, during, reason) values
  ('d9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-000000000002', '[2027-01-10 12:00+08,2027-01-10 12:00+08)', 'Empty')$$,
  '23514', null, 'an empty time range is refused');
select throws_ok($$update public.facilities set facility_type = 'tennis'
  where id = 'e9000000-0000-0000-0000-000000000001'$$, '42501', null,
  'facility type is not an updatable column');
select throws_ok($$delete from public.facilities where id = 'e9000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'facilities are archived, never deleted');
reset role;

select ok(exists (select 1 from public.audit_log where entity = 'resource_blocks' and action = 'insert'
  and actor_id = 'c9000000-0000-0000-0000-000000000002'), 'blocks are audited with the owner as actor');

------------------------------------------------------------------ staff and member
select pg_temp.act_as('c9000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.resources), 2, 'staff see the courts');
select is((select count(*)::int from public.resource_blocks), 2, 'staff see maintenance blocks');
select is_empty($$update public.resources set name = 'X' returning 1$$, 'staff cannot rename courts');
select throws_ok($$insert into public.resource_blocks (org_id, resource_id, during, reason) values
  ('d9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-000000000002', '[2027-02-01 08:00+08,2027-02-01 09:00+08)', 'Staff')$$,
  '42501', null, 'staff cannot add blocks');
reset role;

select pg_temp.act_as('c9000000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.facilities), 1, 'members see active facilities');
select is_empty($$select 1 from public.resource_blocks$$, 'members never see block reasons');
reset role;

-- Archive court 2: members stop seeing it, staff still do.
select pg_temp.act_as('c9000000-0000-0000-0000-000000000002');
update public.resources set active = false where id = 'f9000000-0000-0000-0000-000000000002';
reset role;
select pg_temp.act_as('c9000000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.resources), 1, 'members don''t see archived courts');
reset role;

------------------------------------------------------------------ other company
select pg_temp.act_as('c9000000-0000-0000-0000-000000000005');
select is_empty($$select 1 from public.facilities where org_id = 'd9000000-0000-0000-0000-00000000000a'$$,
  'another company''s owner sees no facilities');
select is_empty($$select 1 from public.resources where org_id = 'd9000000-0000-0000-0000-00000000000a'$$,
  'another company''s owner sees no courts');
select is_empty($$update public.facilities set name = 'Hacked' returning 1$$,
  'another company''s owner cannot rename facilities');
reset role;

------------------------------------------------------------------ feature disabled → hidden, unwritable, kept
update public.org_features set enabled = false
where org_id = 'd9000000-0000-0000-0000-00000000000a' and facility_type = 'pickleball';

select pg_temp.act_as('c9000000-0000-0000-0000-000000000002');
select is_empty($$select 1 from public.facilities$$, 'disabled feature: owner sees no facility');
select is_empty($$select 1 from public.resources$$, 'disabled feature: owner sees no courts');
select is_empty($$update public.resources set name = 'X' returning 1$$, 'disabled feature: owner cannot write');
reset role;
select pg_temp.act_as('c9000000-0000-0000-0000-000000000004');
select is_empty($$select 1 from public.facilities$$, 'disabled feature: member sees nothing');
reset role;

select pg_temp.act_as('c9000000-0000-0000-0000-000000000001', 'aal2');
select is((select count(*)::int from public.resources where org_id = 'd9000000-0000-0000-0000-00000000000a'), 2,
  'super admin still sees the courts (platform config)');
reset role;

update public.org_features set enabled = true
where org_id = 'd9000000-0000-0000-0000-00000000000a' and facility_type = 'pickleball';
select pg_temp.act_as('c9000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.resources), 2, 're-enabled: everything is back unchanged');
reset role;

------------------------------------------------------------------ suspended company: read-only
update public.organizations set status = 'suspended' where id = 'd9000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('c9000000-0000-0000-0000-000000000002');
select is_empty($$update public.facilities set name = 'Renamed' returning 1$$,
  'suspended company: owner cannot change facilities');
select throws_ok($$insert into public.resource_blocks (org_id, resource_id, during, reason) values
  ('d9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-000000000002', '[2027-03-01 08:00+08,2027-03-01 09:00+08)', 'Suspended')$$,
  '42501', null, 'suspended company: owner cannot add blocks');
reset role;
update public.organizations set status = 'active' where id = 'd9000000-0000-0000-0000-00000000000a';

------------------------------------------------------------------ archived facility: courts frozen
select pg_temp.act_as('c9000000-0000-0000-0000-000000000002');
update public.facilities set active = false where id = 'e9000000-0000-0000-0000-000000000001';
select throws_ok($$insert into public.resources (org_id, facility_id, name) values
  ('d9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-000000000001', 'Court 9')$$,
  '42501', null, 'archived facility: no new courts');
update public.facilities set active = true where id = 'e9000000-0000-0000-0000-000000000001';
select is((select active from public.facilities where id = 'e9000000-0000-0000-0000-000000000001'), true,
  'archived facility can be restored');
reset role;

------------------------------------------------------------------ catalogue config
select throws_ok($$update public.facility_types set config = '{"resource": {}}' where key = 'tennis'$$,
  '23514', null, 'a facility type config without a resource noun is refused');

select throws_ok($$update public.facility_types
  set config = '{"resource": {"singular": "Court", "plural": "Courts"}, "attributes": [{"label": "No key", "type": "boolean"}]}'
  where key = 'tennis'$$, '23514', null, 'an attribute without a key is refused');

select * from finish();
rollback;
