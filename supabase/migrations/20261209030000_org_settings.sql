-- Session 008: company settings, branding and booking rules.
-- One org_settings row per company, created with the company. Owners/admins change it through
-- two RPCs (branding, booking rules); every member reads it (it drives the member app's look and
-- booking rules). The super admin reads it like other platform records. Changes are audited.
-- Booking-rule defaults are [Confirm ISS-004]: 14 days ahead, 24 h cancel cut-off, 2 h per day,
-- multi-day off, 10 min hold.

create table public.org_settings (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  -- Colour the owner picked (#rrggbb). The app derives an accessible version per theme.
  brand_color text check (brand_color ~ '^#[0-9a-f]{6}$'),
  -- Object path in the public `branding` bucket, always under the company's own folder.
  logo_path text check (logo_path ~ '^[0-9a-f-]{36}/logo-[0-9]{10,16}\.(png|jpg|webp)$'),
  advance_days integer not null default 14 check (advance_days between 1 and 365),
  cancel_cutoff_hours integer not null default 24 check (cancel_cutoff_hours between 0 and 168),
  max_hours_per_day integer not null default 2 check (max_hours_per_day between 1 and 24),
  multi_day_enabled boolean not null default false,
  pending_hold_minutes integer not null default 10 check (pending_hold_minutes between 5 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint org_settings_logo_in_own_folder check (logo_path is null or logo_path like org_id::text || '/%')
);

create trigger org_settings_set_updated_at before update on public.org_settings
  for each row execute function public.set_updated_at();

create trigger org_settings_audit
  after insert or update or delete on public.org_settings
  for each row execute function private.audit_row_change('org_id', '');

-- Every company has settings: create them with the company, and for companies that exist now.
create function private.create_org_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.org_settings (org_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke all on function private.create_org_settings() from public, anon, authenticated;

create trigger organizations_create_settings
  after insert on public.organizations
  for each row execute function private.create_org_settings();

insert into public.org_settings (org_id) select id from public.organizations on conflict do nothing;

------------------------------------------------------------------------------------------------
-- RLS: read for the company's members and the super admin; no direct writes from the API.
------------------------------------------------------------------------------------------------
alter table public.org_settings enable row level security;

create policy org_settings_select on public.org_settings
  for select to authenticated
  using (public.is_super_admin() or public.is_org_member(org_id));

revoke all on public.org_settings from anon, authenticated;
grant select on public.org_settings to authenticated;

------------------------------------------------------------------------------------------------
-- Writes: owner or admin of an active company. Stale saves are refused (version = updated_at).
------------------------------------------------------------------------------------------------
create function private.require_settings_editor(p_org_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[]) then
    raise exception 'Only the club''s owner or admins can change settings.' using errcode = '42501';
  end if;
  if not public.org_is_active(p_org_id) then
    raise exception 'This club is not active.' using errcode = '42501', hint = 'org_inactive';
  end if;
end;
$$;
revoke all on function private.require_settings_editor(uuid) from public, anon, authenticated;

create function private.lock_settings(p_org_id uuid, p_expected timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated timestamptz;
begin
  select s.updated_at into v_updated from public.org_settings s where s.org_id = p_org_id for update;
  if not found then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;
  if p_expected is not null and v_updated <> p_expected then
    raise exception 'These settings changed since you opened them.'
      using errcode = '40001', hint = 'settings_changed';
  end if;
end;
$$;
revoke all on function private.lock_settings(uuid, timestamptz) from public, anon, authenticated;

-- Club name, brand colour and logo.
create function public.update_org_branding(
  p_org_id uuid,
  p_name text,
  p_brand_color text,
  p_logo_path text,
  p_expected_version timestamptz
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_version timestamptz;
begin
  perform private.require_settings_editor(p_org_id);
  perform private.lock_settings(p_org_id, p_expected_version);
  if v_name = '' then
    raise exception 'Enter the club''s name.' using errcode = '22023', hint = 'name_required';
  end if;
  if p_logo_path is not null and p_logo_path not like p_org_id::text || '/%' then
    raise exception 'Logo must be in the club''s own folder.' using errcode = '42501';
  end if;

  update public.organizations o set name = v_name where o.id = p_org_id and o.name <> v_name;
  update public.org_settings s
  set brand_color = lower(nullif(btrim(coalesce(p_brand_color, '')), '')),
      logo_path = p_logo_path,
      updated_at = clock_timestamp()
  where s.org_id = p_org_id
  returning s.updated_at into v_version;
  return v_version;
end;
$$;

create function public.update_org_booking_rules(
  p_org_id uuid,
  p_advance_days integer,
  p_cancel_cutoff_hours integer,
  p_max_hours_per_day integer,
  p_multi_day_enabled boolean,
  p_pending_hold_minutes integer,
  p_expected_version timestamptz
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version timestamptz;
begin
  perform private.require_settings_editor(p_org_id);
  perform private.lock_settings(p_org_id, p_expected_version);
  update public.org_settings s
  set advance_days = p_advance_days,
      cancel_cutoff_hours = p_cancel_cutoff_hours,
      max_hours_per_day = p_max_hours_per_day,
      multi_day_enabled = p_multi_day_enabled,
      pending_hold_minutes = p_pending_hold_minutes,
      updated_at = clock_timestamp()
  where s.org_id = p_org_id
  returning s.updated_at into v_version;
  return v_version;
end;
$$;

revoke all on function public.update_org_branding(uuid, text, text, text, timestamptz) from public, anon;
revoke all on function public.update_org_booking_rules(uuid, integer, integer, integer, boolean, integer, timestamptz)
  from public, anon;
grant execute on function public.update_org_branding(uuid, text, text, text, timestamptz) to authenticated;
grant execute on function public.update_org_booking_rules(uuid, integer, integer, integer, boolean, integer, timestamptz)
  to authenticated;

------------------------------------------------------------------------------------------------
-- Storage: public `branding` bucket (logos only). 1 MB, PNG/JPEG/WebP (no SVG: it can carry
-- script). The app re-encodes logos in the browser, which strips EXIF, before upload.
------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function public.can_manage_branding_object(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folder text := split_part(p_name, '/', 1);
  v_org uuid;
begin
  if v_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  v_org := v_folder::uuid;
  return public.has_org_role(v_org, array['owner', 'admin']::public.org_role[])
     and public.org_is_active(v_org);
end;
$$;
revoke all on function public.can_manage_branding_object(text) from public, anon;
grant execute on function public.can_manage_branding_object(text) to authenticated;

-- Managers can list their own folder's objects (needed to replace and delete old logos).
create policy branding_select on storage.objects
  for select to authenticated
  using (bucket_id = 'branding' and public.can_manage_branding_object(name));

create policy branding_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'branding' and public.can_manage_branding_object(name));

create policy branding_update on storage.objects
  for update to authenticated
  using (bucket_id = 'branding' and public.can_manage_branding_object(name))
  with check (bucket_id = 'branding' and public.can_manage_branding_object(name));

create policy branding_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'branding' and public.can_manage_branding_object(name));
