-- Session 026: backups (ADR-029). Bryan's answers 2026-12-11: files are encrypted with a
-- passphrase; only the super admin runs backups; default schedule daily at 03:00 Asia/Manila,
-- keep 14; data only (no uploaded photos or logos). Free plans only: Edge Functions, pg_cron,
-- pg_net and Vault. Secrets (passphrase, Google client secret and refresh token, cron secret)
-- live in Vault and are never readable by API roles; the browser can only replace them.

------------------------------------------------------------------------------------------------
-- Settings (one row) and run history. Platform-global: no org_id by design (schema.md).
------------------------------------------------------------------------------------------------
create table public.backup_settings (
  id boolean primary key default true check (id),
  schedule_enabled boolean not null default false,
  frequency text not null default 'daily' check (frequency in ('daily', 'weekly')),
  -- ISO weekday 1 (Mon) – 7 (Sun), used when weekly.
  weekday smallint not null default 7 check (weekday between 1 and 7),
  time_of_day time not null default '03:00',
  timezone text not null default 'Asia/Manila',
  keep_count integer not null default 14 check (keep_count between 1 and 365),
  -- Scheduled backups cover all companies (null) or one.
  scope_org_id uuid references public.organizations (id) on delete set null,
  -- Also write one file per company in its own sub-folder (all-companies backups only).
  per_company_files boolean not null default false,
  folder_name text not null default 'Lifestyle Club Backups' check (char_length(btrim(folder_name)) between 1 and 100),
  google_client_id text check (google_client_id ~ '^[A-Za-z0-9._-]{10,200}$'),
  drive_connected boolean not null default false,
  drive_folder_id text,
  -- Address pg_cron calls for scheduled runs (the backup-run Edge Function).
  run_url text check (run_url ~ '^https?://\S+$' and char_length(run_url) <= 300),
  updated_at timestamptz not null default now()
);
insert into public.backup_settings (id) values (true);

create table public.backup_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  started_by uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('manual', 'scheduled')),
  target text not null check (target in ('download', 'drive')),
  org_id uuid references public.organizations (id) on delete set null,
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  file_name text check (char_length(file_name) <= 200),
  size_bytes bigint check (size_bytes >= 0),
  row_count bigint check (row_count >= 0),
  -- A short reason code, never data.
  error text check (char_length(error) <= 80)
);
create index backup_runs_started_idx on public.backup_runs (started_at desc);

create trigger backup_settings_audit after insert or update or delete on public.backup_settings
  for each row execute function private.audit_row_change('id', '');
create trigger backup_runs_audit after insert or update or delete on public.backup_runs
  for each row execute function private.audit_row_change('id', '');

alter table public.backup_settings enable row level security;
alter table public.backup_runs enable row level security;
revoke all on public.backup_settings, public.backup_runs from anon, authenticated;
grant select on public.backup_settings, public.backup_runs to authenticated;
create policy backup_settings_select on public.backup_settings for select to authenticated
  using (public.is_super_admin());
create policy backup_runs_select on public.backup_runs for select to authenticated
  using (public.is_super_admin());

-- OAuth state + PKCE verifier between "Connect" and Google's redirect (10 minutes).
create table private.backup_oauth_states (
  state text primary key,
  code_verifier text not null,
  created_by uuid not null,
  -- The app origin to return to (checked against the allowed origins by the Edge Function).
  return_to text not null,
  created_at timestamptz not null default now()
);

------------------------------------------------------------------------------------------------
-- Vault helpers. Names are fixed; values never leave the database except to the service role.
------------------------------------------------------------------------------------------------
create function private.backup_secret_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_name in ('backup_passphrase', 'google_client_secret', 'google_refresh_token', 'backup_cron_secret')
              then 'lifestyle_' || p_name end;
$$;

create function private.set_backup_secret(p_name text, p_value text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text := private.backup_secret_name(p_name);
  v_id uuid;
begin
  if v_name is null then
    raise exception 'Unknown secret.' using errcode = '22023';
  end if;
  select id into v_id from vault.secrets where name = v_name;
  if p_value is null then
    delete from vault.secrets where id = v_id;
  elsif v_id is null then
    perform vault.create_secret(p_value, v_name);
  else
    perform vault.update_secret(v_id, p_value);
  end if;
end;
$$;

create function private.get_backup_secret(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = private.backup_secret_name(p_name);
$$;
revoke all on function private.backup_secret_name(text), private.set_backup_secret(text, text),
  private.get_backup_secret(text) from public, anon, authenticated;

-- A random secret for pg_cron → backup-run.
select private.set_backup_secret('backup_cron_secret', encode(extensions.gen_random_bytes(32), 'hex'));

------------------------------------------------------------------------------------------------
-- Super admin RPCs (caller JWT; MFA through is_super_admin()).
------------------------------------------------------------------------------------------------
-- private.require_super_admin() comes from session 006.

create function public.admin_backup_check()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
end;
$$;
revoke all on function public.admin_backup_check() from public, anon;
grant execute on function public.admin_backup_check() to authenticated;

-- Settings plus which secrets are set (never their values).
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
  has_client_secret boolean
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
         private.get_backup_secret('google_client_secret') is not null
  from public.backup_settings s;
end;
$$;
revoke all on function public.admin_get_backup_settings() from public, anon;
grant execute on function public.admin_get_backup_settings() to authenticated;

create function public.admin_save_backup_schedule(
  p_enabled boolean,
  p_frequency text,
  p_weekday smallint,
  p_time time,
  p_timezone text,
  p_keep integer,
  p_run_url text,
  -- Null = all companies.
  p_scope_org_id uuid default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'Choose a time zone from the list.' using errcode = '22023', hint = 'timezone';
  end if;
  if p_enabled and p_run_url is null then
    raise exception 'Scheduled backups need the scheduler address.' using errcode = '22023', hint = 'run_url';
  end if;
  begin
    update public.backup_settings
    set schedule_enabled = p_enabled, frequency = p_frequency, weekday = p_weekday, time_of_day = p_time,
        timezone = p_timezone, keep_count = p_keep, scope_org_id = p_scope_org_id,
        run_url = nullif(btrim(p_run_url), ''), updated_at = now();
  exception when check_violation or foreign_key_violation then
    raise exception 'Check the schedule: keep 1 to 365 backups, and a valid address.' using errcode = '22023', hint = 'bad_schedule';
  end;
end;
$$;
revoke all on function public.admin_save_backup_schedule(boolean, text, smallint, time, text, integer, text, uuid) from public, anon;
grant execute on function public.admin_save_backup_schedule(boolean, text, smallint, time, text, integer, text, uuid) to authenticated;

create function public.admin_save_drive_settings(p_client_id text, p_folder_name text, p_per_company boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.backup_settings;
begin
  perform private.require_super_admin();
  select * into v_old from public.backup_settings for update;
  begin
    update public.backup_settings
    set google_client_id = nullif(btrim(p_client_id), ''), folder_name = btrim(p_folder_name),
        per_company_files = p_per_company,
        -- A new folder name or app means the next backup finds or creates the folder again.
        drive_folder_id = case when btrim(p_folder_name) = v_old.folder_name
                                 and nullif(btrim(p_client_id), '') is not distinct from v_old.google_client_id
                               then drive_folder_id end,
        updated_at = now();
  exception when check_violation then
    raise exception 'Check the client ID and folder name.' using errcode = '22023', hint = 'bad_drive';
  end;
end;
$$;
revoke all on function public.admin_save_drive_settings(text, text, boolean) from public, anon;
grant execute on function public.admin_save_drive_settings(text, text, boolean) to authenticated;

-- Write-only: the passphrase (≥ 12 characters) or the Google client secret.
create function public.admin_set_backup_secret(p_name text, p_value text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  if p_name not in ('backup_passphrase', 'google_client_secret') then
    raise exception 'Unknown secret.' using errcode = '22023';
  end if;
  if p_name = 'backup_passphrase' and char_length(coalesce(p_value, '')) < 12 then
    raise exception 'Use at least 12 characters.' using errcode = '22023', hint = 'short_passphrase';
  end if;
  if p_name = 'google_client_secret' and (p_value is null or p_value !~ '^[A-Za-z0-9._-]{8,200}$') then
    raise exception 'Paste the client secret from Google Cloud.' using errcode = '22023', hint = 'bad_secret';
  end if;
  perform private.set_backup_secret(p_name, p_value);
  -- Recorded without the value.
  insert into public.audit_log (actor_id, action, entity, entity_id, changed_fields)
  values (auth.uid(), 'update', 'backup_secrets', p_name, array[p_name]);
end;
$$;
revoke all on function public.admin_set_backup_secret(text, text) from public, anon;
grant execute on function public.admin_set_backup_secret(text, text) to authenticated;

create function public.admin_disconnect_drive()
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
    schedule_enabled = false, updated_at = now();
end;
$$;
revoke all on function public.admin_disconnect_drive() from public, anon;
grant execute on function public.admin_disconnect_drive() to authenticated;

------------------------------------------------------------------------------------------------
-- Service-role RPCs, used only by the backup Edge Functions.
------------------------------------------------------------------------------------------------
create function public.service_backup_secret(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select private.get_backup_secret(p_name);
$$;

create function public.service_backup_settings()
returns setof public.backup_settings
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.backup_settings;
$$;

-- Ids and emails only (to recreate sign-ins on restore). No password hashes.
create function public.service_backup_users(p_org_id uuid default null)
returns table (id uuid, email text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text, u.created_at from auth.users u
  where p_org_id is null
     or exists (select 1 from public.org_members m where m.user_id = u.id and m.org_id = p_org_id)
  order by u.created_at, u.id;
$$;

create function public.service_backup_run_start(p_kind text, p_target text, p_org_id uuid, p_by uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_by is not null then
    perform set_config('app.actor_id', p_by::text, true);
  end if;
  insert into public.backup_runs (kind, target, org_id, started_by)
  values (p_kind, p_target, p_org_id, p_by) returning id into v_id;
  return v_id;
end;
$$;

create function public.service_backup_run_finish(
  p_run_id uuid, p_ok boolean, p_file_name text, p_size bigint, p_rows bigint, p_error text
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.backup_runs
  set finished_at = now(), status = case when p_ok then 'succeeded' else 'failed' end,
      file_name = left(p_file_name, 200), size_bytes = p_size, row_count = p_rows, error = left(p_error, 80)
  where id = p_run_id and status = 'running';
$$;

create function public.service_oauth_state_save(p_state text, p_verifier text, p_user uuid, p_return_to text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.backup_oauth_states where created_at < now() - interval '10 minutes';
  insert into private.backup_oauth_states (state, code_verifier, created_by, return_to)
  values (p_state, p_verifier, p_user, p_return_to);
$$;

-- One use only; null when unknown or older than 10 minutes.
create function public.service_oauth_state_take(p_state text)
returns table (code_verifier text, created_by uuid, return_to text)
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.backup_oauth_states s where s.state = p_state
  returning s.code_verifier, case when s.created_at > now() - interval '10 minutes' then s.created_by end, s.return_to;
$$;

create function public.service_drive_connected(p_refresh_token text, p_by uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform set_config('app.actor_id', p_by::text, true);
  perform private.set_backup_secret('google_refresh_token', p_refresh_token);
  update public.backup_settings set drive_connected = true, drive_folder_id = null, updated_at = now();
end;
$$;

create function public.service_drive_folder(p_folder_id text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.backup_settings set drive_folder_id = p_folder_id;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.service_backup_secret(text)', 'public.service_backup_settings()', 'public.service_backup_users(uuid)',
    'public.service_backup_run_start(text, text, uuid, uuid)',
    'public.service_backup_run_finish(uuid, boolean, text, bigint, bigint, text)',
    'public.service_oauth_state_save(text, text, uuid, text)', 'public.service_oauth_state_take(text)',
    'public.service_drive_connected(text, uuid)', 'public.service_drive_folder(text)']
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;

------------------------------------------------------------------------------------------------
-- Schedule. "Due" = the latest slot (daily, or weekly on the weekday) at time_of_day in the
-- chosen time zone has passed and no scheduled run started since it. Mirrored in TypeScript
-- (supabase/functions/_shared/backup-schedule.ts) for unit tests.
------------------------------------------------------------------------------------------------
create function private.backup_latest_slot(p_now timestamptz, p_frequency text, p_weekday smallint, p_time time, p_tz text)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone p_tz;
  v_day date := v_local::date;
begin
  if p_frequency = 'weekly' then
    v_day := v_day - ((extract(isodow from v_day)::int - p_weekday + 7) % 7);
    if v_day + p_time > v_local then
      v_day := v_day - 7;
    end if;
  elsif v_day + p_time > v_local then
    v_day := v_day - 1;
  end if;
  return (v_day + p_time) at time zone p_tz;
end;
$$;

create function private.backup_tick()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  s public.backup_settings;
  v_slot timestamptz;
begin
  -- Runs that never finished (function limit hit) are closed with a reason.
  update public.backup_runs set status = 'failed', finished_at = now(), error = 'timed_out'
  where status = 'running' and started_at < now() - interval '30 minutes';

  select * into s from public.backup_settings;
  if not s.schedule_enabled or not s.drive_connected or s.run_url is null then
    return;
  end if;
  v_slot := private.backup_latest_slot(now(), s.frequency, s.weekday, s.time_of_day, s.timezone);
  if exists (select 1 from public.backup_runs r where r.kind = 'scheduled' and r.started_at >= v_slot) then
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
revoke all on function private.backup_latest_slot(timestamptz, text, smallint, time, text), private.backup_tick()
  from public, anon, authenticated;

select cron.schedule('backup-tick', '*/15 * * * *', 'select private.backup_tick()');
