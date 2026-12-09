-- Session 007: the super admin adds and manages company users (ADR-005, ADR-012).
-- The Edge Function admin-add-org-user calls these RPCs with the caller's own JWT, so the super
-- admin + MFA check, the max_users trigger and the audit actor all come from the database.
-- The service role is used only to look up / invite the auth user and for the rate limit.

------------------------------------------------------------------------------------------------
-- Company users: who they are, for the people allowed to see them.
-- owner/admin/staff of the company, or the super admin during a logged support visit (ADR-011).
-- Email comes from auth.users and is returned to the super admin only.
------------------------------------------------------------------------------------------------
create function public.org_users(p_org_id uuid)
returns table (
  user_id uuid,
  full_name text,
  email text,
  role public.org_role,
  status public.org_member_status,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_super boolean := public.has_support_access(p_org_id);
begin
  if not (v_super
          or public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[])) then
    if public.is_super_admin() then
      raise exception 'Open a support visit to see this company''s users.'
        using errcode = '42501', hint = 'support_visit_required';
    end if;
    raise exception 'You can''t see this company''s users.' using errcode = '42501';
  end if;
  return query
  select
    m.user_id,
    p.full_name,
    case when v_super then u.email::text else null end,
    m.role,
    m.status,
    m.created_at
  from public.org_members m
  left join public.profiles p on p.id = m.user_id
  left join auth.users u on u.id = m.user_id
  where m.org_id = p_org_id
  order by m.status, coalesce(p.full_name, ''), m.created_at;
end;
$$;

-- Seats used / limit: owner/admin of the company or the super admin (no people data).
create function public.org_user_usage(p_org_id uuid)
returns table (users_used integer, max_users integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.is_super_admin()
          or public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[])) then
    raise exception 'You can''t see this company''s user limit.' using errcode = '42501';
  end if;
  return query
  select private.org_counted_user_total(o.id), o.max_users
  from public.organizations o
  where o.id = p_org_id;
end;
$$;

------------------------------------------------------------------------------------------------
-- Add a user to a company (called by the Edge Function with the super admin's JWT).
-- The user-limit trigger raises P0001 hint org_user_limit_reached when the company is full.
------------------------------------------------------------------------------------------------
create function public.admin_add_org_member(
  p_org_id uuid,
  p_user_id uuid,
  p_role public.org_role,
  p_full_name text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(coalesce(p_full_name, '')), '');
begin
  perform private.require_super_admin();
  if p_role is null then
    raise exception 'Role is required.' using errcode = '22004';
  end if;
  if not exists (select 1 from public.organizations o where o.id = p_org_id) then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'Unknown user.' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.org_members m where m.org_id = p_org_id and m.user_id = p_user_id) then
    raise exception 'This person is already in this company.'
      using errcode = '23505', hint = 'already_member';
  end if;
  if char_length(coalesce(v_name, '')) > 120 then
    raise exception 'Name is too long.' using errcode = '22001';
  end if;

  insert into public.org_members (org_id, user_id, role) values (p_org_id, p_user_id, p_role);

  -- Fill in the name only if the person has none yet (never overwrite their own profile).
  if v_name is not null then
    update public.profiles p set full_name = v_name where p.id = p_user_id and p.full_name is null;
  end if;
end;
$$;

-- Fails fast before an invite is sent: super admin check and a free seat (the trigger still has
-- the final say when the row is inserted).
create function public.admin_check_can_add_org_member(p_org_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_max integer;
begin
  perform private.require_super_admin();
  select o.max_users into v_max from public.organizations o where o.id = p_org_id;
  if not found then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;
  if v_max is not null and private.org_counted_user_total(p_org_id) >= v_max then
    raise exception 'This company has reached its limit of % users.', v_max
      using errcode = 'P0001', hint = 'org_user_limit_reached';
  end if;
end;
$$;

create function public.admin_set_org_member_role(p_org_id uuid, p_user_id uuid, p_role public.org_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  if p_role is null then
    raise exception 'Role is required.' using errcode = '22004';
  end if;
  update public.org_members m set role = p_role
  where m.org_id = p_org_id and m.user_id = p_user_id and m.role <> p_role;
  if not found and not exists (
    select 1 from public.org_members m where m.org_id = p_org_id and m.user_id = p_user_id
  ) then
    raise exception 'This person isn''t in this company.' using errcode = 'P0002';
  end if;
end;
$$;

-- Deactivate keeps the row (and history); reactivate goes through the user-limit trigger.
create function public.admin_set_org_member_status(
  p_org_id uuid,
  p_user_id uuid,
  p_status public.org_member_status
)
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
  update public.org_members m set status = p_status
  where m.org_id = p_org_id and m.user_id = p_user_id and m.status <> p_status;
  if not found and not exists (
    select 1 from public.org_members m where m.org_id = p_org_id and m.user_id = p_user_id
  ) then
    raise exception 'This person isn''t in this company.' using errcode = 'P0002';
  end if;
end;
$$;

------------------------------------------------------------------------------------------------
-- Service-role-only helpers for the Edge Function.
------------------------------------------------------------------------------------------------

-- Looks up an existing account by email (auth.users is not reachable through the API).
create function public.service_find_user_id_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
$$;

-- Fixed-window rate limit. Returns true when the call is allowed.
create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

create function public.service_rate_limit_hit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into private.rate_limits (key, window_start, hits) values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into v_hits;
  -- Old windows are cleaned up opportunistically.
  delete from private.rate_limits r where r.window_start < now() - interval '1 day';
  return v_hits <= p_max;
end;
$$;

------------------------------------------------------------------------------------------------
-- Grants
------------------------------------------------------------------------------------------------
revoke all on function public.org_users(uuid) from public, anon;
revoke all on function public.org_user_usage(uuid) from public, anon;
revoke all on function public.admin_add_org_member(uuid, uuid, public.org_role, text) from public, anon;
revoke all on function public.admin_check_can_add_org_member(uuid) from public, anon;
revoke all on function public.admin_set_org_member_role(uuid, uuid, public.org_role) from public, anon;
revoke all on function public.admin_set_org_member_status(uuid, uuid, public.org_member_status)
  from public, anon;
revoke all on function public.service_find_user_id_by_email(text) from public, anon, authenticated;
revoke all on function public.service_rate_limit_hit(text, integer, integer)
  from public, anon, authenticated;

grant execute on function public.org_users(uuid) to authenticated;
grant execute on function public.org_user_usage(uuid) to authenticated;
grant execute on function public.admin_add_org_member(uuid, uuid, public.org_role, text) to authenticated;
grant execute on function public.admin_check_can_add_org_member(uuid) to authenticated;
grant execute on function public.admin_set_org_member_role(uuid, uuid, public.org_role) to authenticated;
grant execute on function public.admin_set_org_member_status(uuid, uuid, public.org_member_status)
  to authenticated;
grant execute on function public.service_find_user_id_by_email(text) to service_role;
grant execute on function public.service_rate_limit_hit(text, integer, integer) to service_role;
