-- Session 026: backups (ADR-029). Only the super admin with MFA reads or changes backup
-- settings and history; secrets are write-only and never readable by API roles; service RPCs
-- are for the service role only; the schedule slot logic across time zones.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email) values
  ('c2600000-0000-0000-0000-000000000001', 'bk-super@example.test'),
  ('c2600000-0000-0000-0000-000000000002', 'bk-owner@example.test');
insert into public.platform_admins (user_id) values ('c2600000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name) values ('d2600000-0000-0000-0000-00000000000a', 'bk-club', 'Backup Club');
insert into public.org_members (org_id, user_id, role) values
  ('d2600000-0000-0000-0000-00000000000a', 'c2600000-0000-0000-0000-000000000002', 'owner');

-- Start from defaults even if an earlier E2E run set a passphrase (rolled back at the end).
select private.set_backup_secret('backup_passphrase', null);
create temp table audit_base as select count(*)::int n from public.audit_log where entity = 'backup_secrets';
grant select on audit_base to authenticated;

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ super admin
select pg_temp.act_as('c2600000-0000-0000-0000-000000000001');
select results_eq($$select schedule_enabled, frequency, time_of_day, timezone, keep_count, has_passphrase
  from public.admin_get_backup_settings()$$,
  $$values (false, 'daily'::text, '03:00'::time, 'Asia/Manila'::text, 14, false)$$,
  'defaults: daily at 03:00 Manila, keep 14, no passphrase yet');
select throws_ok($$select public.admin_set_backup_secret('backup_passphrase', 'short')$$, '22023', null,
  'a passphrase needs at least 12 characters');
select lives_ok($$select public.admin_set_backup_secret('backup_passphrase', 'correct horse battery')$$, 'the super admin sets a passphrase');
select is((select has_passphrase from public.admin_get_backup_settings()), true, 'settings show it is set, not its value');
select throws_ok($$select public.admin_set_backup_secret('google_refresh_token', 'x')$$, '22023', null,
  'the refresh token cannot be set from the app');
select throws_ok($$select public.admin_save_backup_schedule(true, 'daily', 7::smallint, '03:00', 'Asia/Manila', 14, null)$$,
  '22023', null, 'a schedule needs the scheduler address');
select throws_ok($$select public.admin_save_backup_schedule(false, 'daily', 7::smallint, '03:00', 'Mars/Base', 14, null)$$,
  '22023', null, 'time zones must be real');
select lives_ok($$select public.admin_save_backup_schedule(true, 'weekly', 1::smallint, '02:30', 'Asia/Manila', 7, 'http://127.0.0.1:56421/functions/v1/backup-run', 'd2600000-0000-0000-0000-00000000000a')$$,
  'the super admin saves a weekly schedule for one company');
select is((select count(*)::int from public.audit_log where entity = 'backup_secrets' and after is null and before is null)
  - (select n from audit_base), 1,
  'setting a secret is audited without its value');

------------------------------------------------------------------ everyone else
select pg_temp.act_as('c2600000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$select * from public.admin_get_backup_settings()$$, '42501', null, 'not without MFA');
select pg_temp.act_as('c2600000-0000-0000-0000-000000000002');
select throws_ok($$select * from public.admin_get_backup_settings()$$, '42501', null, 'a club owner cannot read backup settings');
select throws_ok($$select public.admin_set_backup_secret('backup_passphrase', 'owner tries this one')$$, '42501', null,
  'or set the passphrase');
select is((select count(*)::int from public.backup_settings) + (select count(*)::int from public.backup_runs), 0,
  'or read settings and history directly');
select throws_ok($$select public.service_backup_secret('backup_passphrase')$$, '42501', null,
  'service RPCs are closed to signed-in users');
select throws_ok($$select * from public.service_backup_users()$$, '42501', null, 'including the user list');
select throws_ok($$select * from vault.decrypted_secrets$$, '42501', null, 'Vault is not readable');

------------------------------------------------------------------ service role and schedule
reset role;
set local role service_role;
select is(public.service_backup_secret('backup_passphrase'), 'correct horse battery', 'the service role reads the passphrase');
select ok(exists (select 1 from public.service_backup_users('d2600000-0000-0000-0000-00000000000a') where email = 'bk-owner@example.test'),
  'and the club''s sign-ins (ids and emails only)');
reset role;
select is(private.backup_latest_slot('2026-12-11 18:00+00', 'daily', 7::smallint, '03:00', 'Asia/Manila'),
  '2026-12-11 19:00+00'::timestamptz - interval '1 day',
  'daily: 02:00 Manila on the 12th → the slot is 03:00 on the 11th');
select is(private.backup_latest_slot('2026-12-14 01:00+00', 'weekly', 1::smallint, '03:00', 'Asia/Manila'),
  '2026-12-13 19:00+00'::timestamptz,
  'weekly Monday 03:00 Manila: Monday 09:00 → that morning''s slot');

select * from finish();
rollback;
