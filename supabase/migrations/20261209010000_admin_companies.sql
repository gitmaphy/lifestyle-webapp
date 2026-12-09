-- Session 006: super admin company management (ADR-005, CLAUDE.md §2.1 / §2.7).
-- Every write goes through a security definer RPC that checks public.is_super_admin() (MFA
-- included). The audit triggers from session 005 record each change with the admin as actor.

------------------------------------------------------------------------------------------------
-- Guard
------------------------------------------------------------------------------------------------
create function private.require_super_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only the super admin can manage companies.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function private.require_super_admin() from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- Edit-conflict token: the latest change to the company row or its features. The edit form
-- sends it back so a save never silently overwrites another admin's newer changes.
------------------------------------------------------------------------------------------------
create function private.company_version(p_org_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(
    (select o.updated_at from public.organizations o where o.id = p_org_id),
    (select max(f.updated_at) from public.org_features f where f.org_id = p_org_id)
  );
$$;

revoke all on function private.company_version(uuid) from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- Time zones the database accepts (the browser's list can differ by tzdata version).
------------------------------------------------------------------------------------------------
create function public.admin_list_timezones()
returns setof text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  return query
  select z.name from pg_catalog.pg_timezone_names z
  where z.name = 'UTC'
     or (z.name ~ '^[A-Z][A-Za-z_]+/[A-Za-z_/+-]+$' and z.name !~ '^(Etc|posix|right|SystemV)/')
  order by z.name;
end;
$$;

------------------------------------------------------------------------------------------------
-- List: every company with its user count and enabled features. Counts only, no people, so the
-- list needs no support visit (ISS-014).
------------------------------------------------------------------------------------------------
create function public.admin_list_companies()
returns table (
  id uuid,
  slug text,
  name text,
  status public.org_status,
  paid_until date,
  timezone text,
  currency char(3),
  max_users integer,
  users_used integer,
  enabled_features text[],
  created_at timestamptz,
  version timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  return query
  select
    o.id,
    o.slug,
    o.name,
    o.status,
    o.paid_until,
    o.timezone,
    o.currency,
    o.max_users,
    private.org_counted_user_total(o.id),
    coalesce(
      (select array_agg(f.facility_type order by t.sort_order)
       from public.org_features f
       join public.facility_types t on t.key = f.facility_type
       where f.org_id = o.id and f.enabled and t.active),
      array[]::text[]
    ),
    o.created_at,
    private.company_version(o.id)
  from public.organizations o
  order by o.name;
end;
$$;

------------------------------------------------------------------------------------------------
-- Features: the list given is exactly what is enabled. Others are switched off, never deleted.
------------------------------------------------------------------------------------------------
create function public.admin_set_org_features(p_org_id uuid, p_features text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_unknown text;
  v_type record;
  v_enable boolean;
begin
  perform private.require_super_admin();
  -- Lock the company so two admins saving features at once apply one after the other.
  perform 1 from public.organizations o where o.id = p_org_id for update;
  if not found then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;

  select k into v_unknown
  from unnest(coalesce(p_features, array[]::text[])) as k
  where not exists (select 1 from public.facility_types t where t.key = k and t.active)
  limit 1;
  if v_unknown is not null then
    raise exception 'Unknown feature "%".', v_unknown using errcode = '22023';
  end if;

  for v_type in select t.key from public.facility_types t where t.active loop
    v_enable := v_type.key = any (coalesce(p_features, array[]::text[]));
    if exists (
      select 1 from public.org_features f
      where f.org_id = p_org_id and f.facility_type = v_type.key
    ) then
      update public.org_features f
      set enabled = v_enable
      where f.org_id = p_org_id and f.facility_type = v_type.key and f.enabled <> v_enable;
    elsif v_enable then
      insert into public.org_features (org_id, facility_type, enabled)
      values (p_org_id, v_type.key, true);
    end if;
  end loop;
end;
$$;

------------------------------------------------------------------------------------------------
-- Max users: null = unlimited (ISS-009 default). Lowering it below current use removes no one;
-- the user-limit trigger only blocks new users.
------------------------------------------------------------------------------------------------
create function public.admin_set_max_users(p_org_id uuid, p_max_users integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  update public.organizations o
  set max_users = p_max_users
  where o.id = p_org_id and o.max_users is distinct from p_max_users;
  if not found and not exists (select 1 from public.organizations o where o.id = p_org_id) then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;
end;
$$;

------------------------------------------------------------------------------------------------
-- Status: active / suspended / archived. Only the status changes; no data is touched (§2.6).
------------------------------------------------------------------------------------------------
create function public.admin_set_org_status(p_org_id uuid, p_status public.org_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  if p_status is null then
    raise exception 'Status is required.' using errcode = '22004';
  end if;
  update public.organizations o
  set status = p_status
  where o.id = p_org_id and o.status <> p_status;
  if not found and not exists (select 1 from public.organizations o where o.id = p_org_id) then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;
end;
$$;

------------------------------------------------------------------------------------------------
-- Create (p_org_id null) or edit a company, its max users and features in one transaction.
-- Slug and currency are fixed after creation: links and prices depend on them.
------------------------------------------------------------------------------------------------
create function public.admin_upsert_company(
  p_org_id uuid,
  p_name text,
  p_slug text,
  p_timezone text,
  p_currency text,
  p_max_users integer,
  p_features text[],
  p_expected_version timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_org_id;
  v_name text := btrim(coalesce(p_name, ''));
  v_current public.organizations;
begin
  perform private.require_super_admin();
  if v_name = '' then
    raise exception 'Company name is required.' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.organizations (slug, name, timezone, currency, max_users)
    values (
      p_slug,
      v_name,
      coalesce(p_timezone, 'Asia/Manila'),
      coalesce(p_currency, 'PHP'),
      p_max_users
    )
    returning id into v_id;
  else
    select * into v_current from public.organizations o where o.id = v_id for update;
    if not found then
      raise exception 'Unknown company.' using errcode = 'P0002';
    end if;
    -- Lock the features too, then refuse the save if anything changed since the form loaded.
    perform 1 from public.org_features f where f.org_id = v_id for update;
    if p_expected_version is not null
       and private.company_version(v_id) is distinct from p_expected_version then
      raise exception 'Someone else changed this company while you were editing.'
        using errcode = '40001', hint = 'company_changed';
    end if;
    if p_slug is distinct from v_current.slug then
      raise exception 'A company''s web address can''t change after it is created.'
        using errcode = '22023', hint = 'slug_fixed';
    end if;
    if p_currency is distinct from v_current.currency::text then
      raise exception 'A company''s currency can''t change after it is created.'
        using errcode = '22023', hint = 'currency_fixed';
    end if;
    update public.organizations o
    set name = v_name, timezone = coalesce(p_timezone, o.timezone)
    where o.id = v_id
      and (o.name, o.timezone) is distinct from (v_name, coalesce(p_timezone, o.timezone));
    perform public.admin_set_max_users(v_id, p_max_users);
  end if;

  perform public.admin_set_org_features(v_id, p_features);
  return v_id;
end;
$$;

revoke all on function public.admin_list_companies() from public, anon;
revoke all on function public.admin_set_org_features(uuid, text[]) from public, anon;
revoke all on function public.admin_set_max_users(uuid, integer) from public, anon;
revoke all on function public.admin_set_org_status(uuid, public.org_status) from public, anon;
revoke all on function public.admin_list_timezones() from public, anon;
revoke all on function
  public.admin_upsert_company(uuid, text, text, text, text, integer, text[], timestamptz)
  from public, anon;
grant execute on function public.admin_list_companies() to authenticated;
grant execute on function public.admin_set_org_features(uuid, text[]) to authenticated;
grant execute on function public.admin_set_max_users(uuid, integer) to authenticated;
grant execute on function public.admin_set_org_status(uuid, public.org_status) to authenticated;
grant execute on function public.admin_list_timezones() to authenticated;
grant execute on function
  public.admin_upsert_company(uuid, text, text, text, text, integer, text[], timestamptz)
  to authenticated;
