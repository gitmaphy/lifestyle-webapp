-- Session 008: org settings. Owner/admin change branding and booking rules of their own active
-- company; staff, members, other companies and the super admin can't; members read; audited.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email) values
  ('c8000000-0000-0000-0000-000000000001', 'set-super@example.test'),
  ('c8000000-0000-0000-0000-000000000002', 'set-owner@example.test'),
  ('c8000000-0000-0000-0000-000000000003', 'set-staff@example.test'),
  ('c8000000-0000-0000-0000-000000000004', 'set-member@example.test'),
  ('c8000000-0000-0000-0000-000000000005', 'set-owner-b@example.test'),
  ('c8000000-0000-0000-0000-000000000006', 'set-admin@example.test');
insert into public.platform_admins (user_id) values ('c8000000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name) values
  ('d8000000-0000-0000-0000-00000000000a', 'set-club-a', 'Settings Club A'),
  ('d8000000-0000-0000-0000-00000000000b', 'set-club-b', 'Settings Club B');
insert into public.org_members (org_id, user_id, role) values
  ('d8000000-0000-0000-0000-00000000000a', 'c8000000-0000-0000-0000-000000000002', 'owner'),
  ('d8000000-0000-0000-0000-00000000000a', 'c8000000-0000-0000-0000-000000000003', 'staff'),
  ('d8000000-0000-0000-0000-00000000000a', 'c8000000-0000-0000-0000-000000000004', 'member'),
  ('d8000000-0000-0000-0000-00000000000a', 'c8000000-0000-0000-0000-000000000006', 'admin'),
  ('d8000000-0000-0000-0000-00000000000b', 'c8000000-0000-0000-0000-000000000005', 'owner');

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal1') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

create temp table v (version timestamptz);
grant all on v to authenticated;

select ok(exists (select 1 from public.org_settings where org_id = 'd8000000-0000-0000-0000-00000000000a'),
  'a new company gets settings');
select is((select advance_days || '/' || cancel_cutoff_hours || '/' || max_hours_per_day || '/'
                  || multi_day_enabled || '/' || pending_hold_minutes
           from public.org_settings where org_id = 'd8000000-0000-0000-0000-00000000000a'),
  '14/24/2/false/10', 'booking-rule defaults');

------------------------------------------------------------------ owner
select pg_temp.act_as('c8000000-0000-0000-0000-000000000002');
insert into v select updated_at from public.org_settings where org_id = 'd8000000-0000-0000-0000-00000000000a';
select lives_ok($$update v set version = public.update_org_branding('d8000000-0000-0000-0000-00000000000a',
  ' Club A Renamed ', '#16A34A', 'd8000000-0000-0000-0000-00000000000a/logo-1765250000000.png',
  (select version from v))$$, 'owner saves branding');
select is((select name from public.organizations where id = 'd8000000-0000-0000-0000-00000000000a'),
  'Club A Renamed', 'the club name is saved trimmed');
select is((select brand_color from public.org_settings where org_id = 'd8000000-0000-0000-0000-00000000000a'),
  '#16a34a', 'the brand colour is stored in lower case');
select throws_ok($$select public.update_org_branding('d8000000-0000-0000-0000-00000000000a',
  'X', null, null, '2000-01-01')$$, '40001', null, 'a stale save is refused');
select throws_ok($$select public.update_org_branding('d8000000-0000-0000-0000-00000000000a',
  'X', 'green', null, null)$$, '23514', null, 'a colour that is not #rrggbb is refused');
select throws_ok($$select public.update_org_branding('d8000000-0000-0000-0000-00000000000a',
  'X', null, 'd8000000-0000-0000-0000-00000000000b/logo-1765250000000.png', null)$$, '42501', null,
  'a logo from another company''s folder is refused');
select throws_ok($$select public.update_org_branding('d8000000-0000-0000-0000-00000000000a',
  '  ', null, null, null)$$, '22023', null, 'a blank name is refused');
select lives_ok($$select public.update_org_booking_rules('d8000000-0000-0000-0000-00000000000a',
  30, 12, 3, true, 15, null)$$, 'owner saves booking rules');
select throws_ok($$select public.update_org_booking_rules('d8000000-0000-0000-0000-00000000000a',
  0, 12, 3, true, 15, null)$$, '23514', null, 'out-of-range rules are refused');
select throws_ok($$update public.org_settings set advance_days = 99
  where org_id = 'd8000000-0000-0000-0000-00000000000a'$$, '42501', null,
  'no direct table writes, even for the owner');
select throws_ok($$select public.update_org_booking_rules('d8000000-0000-0000-0000-00000000000b',
  30, 12, 3, true, 15, null)$$, '42501', null, 'owner cannot change another company');
select is_empty($$select 1 from public.org_settings where org_id = 'd8000000-0000-0000-0000-00000000000b'$$,
  'owner cannot read another company''s settings');
reset role;

select is((select max_hours_per_day from public.org_settings where org_id = 'd8000000-0000-0000-0000-00000000000a'),
  3, 'booking rules were saved');
select ok(exists (select 1 from public.audit_log where entity = 'org_settings'
  and org_id = 'd8000000-0000-0000-0000-00000000000a' and action = 'update'
  and actor_id = 'c8000000-0000-0000-0000-000000000002'), 'settings changes are audited with the owner as actor');

------------------------------------------------------------------ admin, staff, member
select pg_temp.act_as('c8000000-0000-0000-0000-000000000006');
select lives_ok($$select public.update_org_booking_rules('d8000000-0000-0000-0000-00000000000a',
  30, 12, 4, true, 15, null)$$, 'admin saves booking rules');
reset role;

select pg_temp.act_as('c8000000-0000-0000-0000-000000000003');
select throws_ok($$select public.update_org_booking_rules('d8000000-0000-0000-0000-00000000000a',
  30, 12, 3, true, 15, null)$$, '42501', null, 'staff cannot update settings');
select is((select count(*)::int from public.org_settings), 1, 'staff read their company''s settings');
reset role;

select pg_temp.act_as('c8000000-0000-0000-0000-000000000004');
select throws_ok($$select public.update_org_branding('d8000000-0000-0000-0000-00000000000a',
  'X', null, null, null)$$, '42501', null, 'members cannot update branding');
select is((select brand_color from public.org_settings), '#16a34a', 'members read branding');
reset role;

------------------------------------------------------------------ super admin, suspended company
select pg_temp.act_as('c8000000-0000-0000-0000-000000000001', 'aal2');
select throws_ok($$select public.update_org_branding('d8000000-0000-0000-0000-00000000000a',
  'X', null, null, null)$$, '42501', null, 'super admin cannot change club settings (support is read-only)');
select is((select count(*)::int from public.org_settings
           where org_id in ('d8000000-0000-0000-0000-00000000000a', 'd8000000-0000-0000-0000-00000000000b')),
  2, 'super admin reads settings');
reset role;

update public.organizations set status = 'suspended' where id = 'd8000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('c8000000-0000-0000-0000-000000000002');
select throws_ok($$select public.update_org_booking_rules('d8000000-0000-0000-0000-00000000000a',
  30, 12, 3, true, 15, null)$$, '42501', null, 'a suspended company''s settings cannot change');
reset role;

select ok(not exists (select 1 from storage.buckets where id = 'branding' and 'image/svg+xml' = any (allowed_mime_types)),
  'the branding bucket refuses SVG');

select * from finish();
rollback;
