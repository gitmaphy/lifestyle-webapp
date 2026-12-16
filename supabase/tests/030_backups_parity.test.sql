-- Session 029: connected account, new client ID drops the sign-in, retries per slot (ADR-032).
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('c2900000-0000-0000-0000-000000000001', 'bp-super@example.test'),
  ('c2900000-0000-0000-0000-000000000002', 'bp-owner@example.test');
insert into public.platform_admins (user_id) values ('c2900000-0000-0000-0000-000000000001');
update public.backup_settings set google_client_id = 'client-one-123', folder_name = 'Backups';

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ connecting
select pg_temp.act_as('c2900000-0000-0000-0000-000000000002');
select throws_ok($$select public.service_drive_connected('t', auth.uid(), 'x@example.test')$$, '42501', null,
  'signed-in users cannot connect Drive directly');
select throws_ok($$select * from public.admin_get_backup_settings()$$, '42501', null,
  'a club user cannot read the connected account');
select is((select count(*)::int from public.backup_settings), 0, 'nor the settings row');

reset role;
set local role service_role;
select lives_ok($$select public.service_drive_connected('refresh-1', 'c2900000-0000-0000-0000-000000000001', 'drive@example.test')$$,
  'the callback stores the sign-in');
select public.service_drive_folder('folder-1');
reset role;
select pg_temp.act_as('c2900000-0000-0000-0000-000000000001');
select results_eq($$select drive_connected, drive_account_email, drive_folder_id from public.admin_get_backup_settings()$$,
  $$values (true, 'drive@example.test'::text, 'folder-1'::text)$$, 'the super admin sees the account and folder');
select is((select count(*)::int from public.audit_log where coalesce(before::text, '') || coalesce(after::text, '') like '%drive@example.test%'),
  0, 'the address never reaches the audit log');

------------------------------------------------------------------ changing the Google app
select public.admin_save_drive_settings('client-one-123', 'Backups', true);
select results_eq($$select drive_connected, drive_folder_id from public.admin_get_backup_settings()$$,
  $$values (true, 'folder-1'::text)$$, 'saving with the same client ID keeps the sign-in');
select public.admin_save_drive_settings('client-two-456', 'Backups', true);
select results_eq($$select drive_connected, drive_account_email, drive_folder_id from public.admin_get_backup_settings()$$,
  $$values (false, null::text, null::text)$$, 'a new client ID needs a new sign-in');
reset role;
select is(private.get_backup_secret('google_refresh_token'), null, 'and the old token is gone');

select public.service_drive_connected('refresh-2', 'c2900000-0000-0000-0000-000000000001');
select pg_temp.act_as('c2900000-0000-0000-0000-000000000001');
select is((select drive_connected from public.admin_get_backup_settings()), true, 'connecting works without an address');
select public.admin_disconnect_drive();
select results_eq($$select drive_connected, drive_account_email, schedule_enabled from public.admin_get_backup_settings()$$,
  $$values (false, null::text, false)$$, 'disconnect clears the account');
reset role;

------------------------------------------------------------------ retries per slot
select ok(private.backup_slot_open('2199-01-01'), 'a slot with no run is open');
insert into public.backup_runs (kind, target, status, started_at) values
  ('scheduled', 'drive', 'failed', '2199-01-01 00:01+00'), ('scheduled', 'drive', 'failed', '2199-01-01 00:16+00');
select ok(private.backup_slot_open('2199-01-01'), 'two failures are tried again');
insert into public.backup_runs (kind, target, status, started_at) values ('scheduled', 'drive', 'failed', '2199-01-01 00:31+00');
select ok(not private.backup_slot_open('2199-01-01'), 'three failures stop until the next slot');
select ok(private.backup_slot_open('2199-01-02'), 'the next slot is open again');
insert into public.backup_runs (kind, target, status, started_at) values ('scheduled', 'drive', 'running', '2199-01-02 00:01+00');
select ok(not private.backup_slot_open('2199-01-02'), 'not while one is running');
update public.backup_runs set status = 'succeeded' where started_at = '2199-01-02 00:01+00';
select ok(not private.backup_slot_open('2199-01-02'), 'nor after one worked');

select * from finish();
rollback;
