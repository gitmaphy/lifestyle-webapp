-- Session 029: backups brought level with the hotel app (ADR-032).
--   * the page shows which Google account is connected and links to the folder;
--   * a new Google client ID drops the old sign-in (it only works with the client it came from);
--   * a failed scheduled backup is tried again, up to 3 times per slot.

-- The address is personal data: super admin only (RLS + RPC), never copied into the audit log.
alter table public.backup_settings
  add column drive_account_email text check (char_length(drive_account_email) <= 320);
drop trigger backup_settings_audit on public.backup_settings;
create trigger backup_settings_audit after insert or update or delete on public.backup_settings
  for each row execute function private.audit_row_change('id', 'drive_account_email');

drop function public.admin_get_backup_settings();
create function public.admin_get_backup_settings()
returns table (
  schedule_enabled boolean,
  frequency text,
  weekday smallint,
  time_of_day time,
  timezone text,
  keep_count integer,
  scope_org_id uuid,
  per_company_files boolean,
  folder_name text,
  google_client_id text,
  drive_connected boolean,
  run_url text,
  has_passphrase boolean,
  has_client_secret boolean,
  drive_account_email text,
  drive_folder_id text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  return query
  select s.schedule_enabled, s.frequency, s.weekday, s.time_of_day, s.timezone, s.keep_count, s.scope_org_id,
         s.per_company_files, s.folder_name, s.google_client_id, s.drive_connected, s.run_url,
         private.get_backup_secret('backup_passphrase') is not null,
         private.get_backup_secret('google_client_secret') is not null,
         s.drive_account_email, s.drive_folder_id
  from public.backup_settings s;
end;
$$;
revoke all on function public.admin_get_backup_settings() from public, anon;
grant execute on function public.admin_get_backup_settings() to authenticated;

create or replace function public.admin_save_drive_settings(p_client_id text, p_folder_name text, p_per_company boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.backup_settings;
  v_same_client boolean;
begin
  perform private.require_super_admin();
  select * into v_old from public.backup_settings for update;
  v_same_client := nullif(btrim(p_client_id), '') is not distinct from v_old.google_client_id;
  begin
    update public.backup_settings
    set google_client_id = nullif(btrim(p_client_id), ''), folder_name = btrim(p_folder_name),
        per_company_files = p_per_company,
        -- A new folder name or app means the next backup finds or creates the folder again.
        drive_folder_id = case when btrim(p_folder_name) = v_old.folder_name and v_same_client
                               then drive_folder_id end,
        drive_connected = drive_connected and v_same_client,
        drive_account_email = case when v_same_client then drive_account_email end,
        updated_at = now();
  exception when check_violation then
    raise exception 'Check the client ID and folder name.' using errcode = '22023', hint = 'bad_drive';
  end;
  if not v_same_client then
    perform private.set_backup_secret('google_refresh_token', null);
  end if;
end;
$$;

create or replace function public.admin_disconnect_drive()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  perform private.set_backup_secret('google_refresh_token', null);
  update public.backup_settings set drive_connected = false, drive_folder_id = null,
    drive_account_email = null, schedule_enabled = false, updated_at = now();
end;
$$;

-- New argument, so the old signature goes (service role only, like before).
drop function public.service_drive_connected(text, uuid);
create function public.service_drive_connected(p_refresh_token text, p_by uuid, p_email text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform set_config('app.actor_id', p_by::text, true);
  perform private.set_backup_secret('google_refresh_token', p_refresh_token);
  update public.backup_settings set drive_connected = true, drive_folder_id = null,
    drive_account_email = left(p_email, 320), updated_at = now();
end;
$$;
revoke all on function public.service_drive_connected(text, uuid, text) from public, anon, authenticated;
grant execute on function public.service_drive_connected(text, uuid, text) to service_role;

-- Is a scheduled backup still owed for this slot? Not once one worked or is running, and not
-- after 3 tries, so a broken sign-in doesn't fill the history.
create function private.backup_slot_open(p_slot timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select count(*) filter (where r.status in ('running', 'succeeded')) = 0 and count(*) < 3
  from public.backup_runs r
  where r.kind = 'scheduled' and r.started_at >= p_slot;
$$;
revoke all on function private.backup_slot_open(timestamptz) from public, anon, authenticated;

create or replace function private.backup_tick()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  s public.backup_settings;
begin
  -- Runs that never finished (function limit hit) are closed with a reason.
  update public.backup_runs set status = 'failed', finished_at = now(), error = 'timed_out'
  where status = 'running' and started_at < now() - interval '30 minutes';

  select * into s from public.backup_settings;
  if not s.schedule_enabled or not s.drive_connected or s.run_url is null then
    return;
  end if;
  if not private.backup_slot_open(
    private.backup_latest_slot(now(), s.frequency, s.weekday, s.time_of_day, s.timezone)
  ) then
    return;
  end if;
  perform net.http_post(
    url := s.run_url,
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-backup-secret', private.get_backup_secret('backup_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 5000
  );
end;
$$;
