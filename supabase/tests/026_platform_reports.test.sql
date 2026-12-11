-- Session 025: platform dashboard and audit log viewer (ADR-028). Platform figures only for the
-- super admin with MFA; audit log scoped by RLS (owner/admin own club, staff nothing); personal
-- and free-text fields never come back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values
  ('c2500000-0000-0000-0000-000000000001', 'pl-super@example.test'),
  ('c2500000-0000-0000-0000-000000000002', 'pl-owner-a@example.test'),
  ('c2500000-0000-0000-0000-000000000003', 'pl-staff-a@example.test'),
  ('c2500000-0000-0000-0000-000000000004', 'pl-owner-b@example.test');
insert into public.platform_admins (user_id) values ('c2500000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name, max_users, paid_until) values
  ('d2500000-0000-0000-0000-00000000000a', 'pl-club-a', 'Platform Club A', 10, current_date - 3),
  ('d2500000-0000-0000-0000-00000000000b', 'pl-club-b', 'Platform Club B', null, current_date + 30);
insert into public.org_features (org_id, facility_type, enabled) values
  ('d2500000-0000-0000-0000-00000000000a', 'tennis', true);
insert into public.org_members (org_id, user_id, role) values
  ('d2500000-0000-0000-0000-00000000000a', 'c2500000-0000-0000-0000-000000000002', 'owner'),
  ('d2500000-0000-0000-0000-00000000000a', 'c2500000-0000-0000-0000-000000000003', 'staff'),
  ('d2500000-0000-0000-0000-00000000000b', 'c2500000-0000-0000-0000-000000000004', 'owner');
-- A walk-in reservation in club A: its audit row carries a name that must never be shown.
insert into public.booking_groups (org_id, guest_name, created_by, total, currency)
  values ('d2500000-0000-0000-0000-00000000000a', 'Walk-in Person', 'c2500000-0000-0000-0000-000000000003', 0, 'PHP');

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ platform overview
select pg_temp.act_as('c2500000-0000-0000-0000-000000000001');
select results_eq($$select name, past_due, users_active, max_users, enabled_features
  from public.platform_overview() where slug like 'pl-club-%'$$,
  $$values ('Platform Club A'::text, true, 2, 10, array['tennis']::text[]),
           ('Platform Club B'::text, false, 1, null::integer, '{}'::text[])$$,
  'the super admin sees users vs limits, features and past-due clubs');
select pg_temp.act_as('c2500000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$select * from public.platform_overview()$$, '42501', null, 'not without MFA');
select pg_temp.act_as('c2500000-0000-0000-0000-000000000002');
select throws_ok($$select * from public.platform_overview()$$, '42501', null, 'a club owner cannot see platform figures');
select pg_temp.act_as('c2500000-0000-0000-0000-000000000003');
select throws_ok($$select * from public.platform_overview()$$, '42501', null, 'or front desk');

------------------------------------------------------------------ audit log viewer
select pg_temp.act_as('c2500000-0000-0000-0000-000000000001');
select ok((select count(*) from public.get_audit_log(p_org_id => 'd2500000-0000-0000-0000-00000000000b')) > 0,
  'the super admin reads any club''s audit trail');
select is((select count(*)::int from public.get_audit_log(p_entity => 'booking_groups', p_org_id => 'd2500000-0000-0000-0000-00000000000a')), 1,
  'filtered by what changed');
select is((select count(*)::int from public.get_audit_log(p_org_id => 'd2500000-0000-0000-0000-00000000000a')
           where (after ? 'guest_name') or (before ? 'guest_name')), 0,
  'names typed by staff never come back');
select ok((select after ? 'org_id' from public.get_audit_log(p_entity => 'booking_groups', p_org_id => 'd2500000-0000-0000-0000-00000000000a')),
  'other fields still do');
select is((select count(*)::int from public.get_audit_log(p_org_id => 'd2500000-0000-0000-0000-00000000000a', p_since => now() + interval '1 day')), 0,
  'filtered by time');

select pg_temp.act_as('c2500000-0000-0000-0000-000000000002');
select ok((select count(*) from public.get_audit_log()) > 0, 'a club owner reads their club''s trail');
select is((select count(*)::int from public.get_audit_log() where org_id is distinct from 'd2500000-0000-0000-0000-00000000000a'), 0,
  'and nothing else');
select pg_temp.act_as('c2500000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.get_audit_log(p_org_id => 'd2500000-0000-0000-0000-00000000000a')), 0,
  'another club''s owner sees none of it');
select pg_temp.act_as('c2500000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.get_audit_log()), 0, 'front desk sees no audit log');

select * from finish();
rollback;
