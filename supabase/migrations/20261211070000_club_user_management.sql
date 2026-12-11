-- Club owners and admins manage their club's people; the super admin sets limits (ADR-031,
-- supersedes the "only super admin adds users" part of ADR-005).
--
-- * Owner/admin of an active club can add people, change roles and remove/restore access through
--   the same RPCs the super admin uses (and the same Edge Function). Direct table writes on
--   org_members stay super-admin only, so every club-side change goes through these checks.
-- * Only the super admin gives or takes the owner role, or changes an owner's access. Nobody
--   changes their own role or access from the club side.
-- * New per-company limits set only by the super admin: max coaches, max courts and areas
--   (resources), max lesson types. Enforced by triggers with the company row locked, like
--   max_users. Null = no limit. Lowering a limit never removes anything; it only blocks new ones.

------------------------------------------------------------------------------------------------
-- Limits
------------------------------------------------------------------------------------------------
alter table public.organizations
  add column max_coaches integer check (max_coaches between 1 and 100000),
  add column max_courts integer check (max_courts between 1 and 100000),
  add column max_lesson_types integer check (max_lesson_types between 1 and 100000);

comment on column public.organizations.max_coaches is 'Active coaches allowed; null = no limit.';
comment on column public.organizations.max_courts is
  'Active courts and areas (resources) allowed; null = no limit.';
comment on column public.organizations.max_lesson_types is
  'Active lesson types allowed; null = no limit.';

create function private.org_item_count(p_org_id uuid, p_kind text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'coach' then
      (select count(*)::int from public.coaches c where c.org_id = p_org_id and c.active)
    when 'court' then
      (select count(*)::int from public.resources r where r.org_id = p_org_id and r.active)
    when 'lesson_type' then
      (select count(*)::int from public.lesson_types l where l.org_id = p_org_id and l.active)
  end;
$$;

-- Runs when a row becomes active (insert, or restore). The company row is locked first so two
-- concurrent adds at the limit run one after the other and the second one sees the first.
create function private.enforce_org_item_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := tg_argv[0];
  v_max integer;
begin
  if not new.active then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.active then
    return new;
  end if;

  select case v_kind
           when 'coach' then o.max_coaches
           when 'court' then o.max_courts
           when 'lesson_type' then o.max_lesson_types
         end
    into v_max
  from public.organizations o
  where o.id = new.org_id
  for update;

  if v_max is null then
    return new;
  end if;
  if private.org_item_count(new.org_id, v_kind) >= v_max then
    raise exception 'This club has reached its limit of % %.', v_max,
      case v_kind
        when 'coach' then 'coaches'
        when 'court' then 'courts and areas'
        else 'lesson types'
      end
      using errcode = 'P0001', hint = 'org_' || v_kind || '_limit_reached';
  end if;
  return new;
end;
$$;

revoke all on function private.org_item_count(uuid, text) from public, anon, authenticated;
revoke all on function private.enforce_org_item_limit() from public, anon, authenticated;

create trigger coaches_enforce_limit
  before insert or update of active on public.coaches
  for each row execute function private.enforce_org_item_limit('coach');
create trigger resources_enforce_limit
  before insert or update of active on public.resources
  for each row execute function private.enforce_org_item_limit('court');
create trigger lesson_types_enforce_limit
  before insert or update of active on public.lesson_types
  for each row execute function private.enforce_org_item_limit('lesson_type');

-- Used / limit for each kind: owner/admin of the club, or the super admin (counts only).
create function public.org_limits(p_org_id uuid)
returns table (kind text, used integer, max integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.is_super_admin()
          or public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[])) then
    raise exception 'You can''t see this club''s limits.' using errcode = '42501';
  end if;
  return query
  select v.kind, v.used, v.max
  from public.organizations o
  cross join lateral (values
    ('users', private.org_counted_user_total(o.id), o.max_users),
    ('coaches', private.org_item_count(o.id, 'coach'), o.max_coaches),
    ('courts', private.org_item_count(o.id, 'court'), o.max_courts),
    ('lesson_types', private.org_item_count(o.id, 'lesson_type'), o.max_lesson_types)
  ) as v(kind, used, max)
  where o.id = p_org_id;
end;
$$;

revoke all on function public.org_limits(uuid) from public, anon;
grant execute on function public.org_limits(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Super admin: list and edit companies with the new limits
------------------------------------------------------------------------------------------------
drop function public.admin_list_companies();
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
  max_coaches integer,
  coaches_used integer,
  max_courts integer,
  courts_used integer,
  max_lesson_types integer,
  lesson_types_used integer,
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
    o.max_coaches,
    private.org_item_count(o.id, 'coach'),
    o.max_courts,
    private.org_item_count(o.id, 'court'),
    o.max_lesson_types,
    private.org_item_count(o.id, 'lesson_type'),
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

drop function public.admin_upsert_company(uuid, text, text, text, text, integer, text[], timestamptz);
create function public.admin_upsert_company(
  p_org_id uuid,
  p_name text,
  p_slug text,
  p_timezone text,
  p_currency text,
  p_max_users integer,
  p_features text[],
  p_expected_version timestamptz default null,
  p_max_coaches integer default null,
  p_max_courts integer default null,
  p_max_lesson_types integer default null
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
    insert into public.organizations (
      slug, name, timezone, currency, max_users, max_coaches, max_courts, max_lesson_types
    )
    values (
      p_slug,
      v_name,
      coalesce(p_timezone, 'Asia/Manila'),
      coalesce(p_currency, 'PHP'),
      p_max_users,
      p_max_coaches,
      p_max_courts,
      p_max_lesson_types
    )
    returning id into v_id;
  else
    select * into v_current from public.organizations o where o.id = v_id for update;
    if not found then
      raise exception 'Unknown company.' using errcode = 'P0002';
    end if;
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
    set name = v_name,
        timezone = coalesce(p_timezone, o.timezone),
        max_coaches = p_max_coaches,
        max_courts = p_max_courts,
        max_lesson_types = p_max_lesson_types
    where o.id = v_id
      and (o.name, o.timezone, o.max_coaches, o.max_courts, o.max_lesson_types)
          is distinct from
          (v_name, coalesce(p_timezone, o.timezone), p_max_coaches, p_max_courts, p_max_lesson_types);
    perform public.admin_set_max_users(v_id, p_max_users);
  end if;

  perform public.admin_set_org_features(v_id, p_features);
  return v_id;
end;
$$;

revoke all on function public.admin_list_companies() from public, anon;
revoke all on function public.admin_upsert_company(
  uuid, text, text, text, text, integer, text[], timestamptz, integer, integer, integer
) from public, anon;
grant execute on function public.admin_list_companies() to authenticated;
grant execute on function public.admin_upsert_company(
  uuid, text, text, text, text, integer, text[], timestamptz, integer, integer, integer
) to authenticated;

------------------------------------------------------------------------------------------------
-- Who may manage a club's people. Returns true for the super admin (MFA included).
-- Owner/admin only while the club is active: a suspended club is read-only (§2.6).
------------------------------------------------------------------------------------------------
create function private.require_org_user_manager(p_org_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.is_super_admin() then
    return true;
  end if;
  if not public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[]) then
    raise exception 'You can''t manage this club''s people.' using errcode = '42501';
  end if;
  if not public.org_is_active(p_org_id) then
    raise exception 'This club is read-only right now.'
      using errcode = '42501', hint = 'org_inactive';
  end if;
  return false;
end;
$$;

revoke all on function private.require_org_user_manager(uuid) from public, anon, authenticated;

-- Club-side rules for changing an existing person: not yourself, and never an owner.
create function private.check_club_side_change(p_org_id uuid, p_user_id uuid, p_new_role public.org_role)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.org_role;
begin
  select m.role into v_role
  from public.org_members m
  where m.org_id = p_org_id and m.user_id = p_user_id;
  if not found then
    raise exception 'This person isn''t in this company.' using errcode = 'P0002';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You can''t change your own role or access.'
      using errcode = '42501', hint = 'own_membership';
  end if;
  if v_role = 'owner' or p_new_role = 'owner' then
    raise exception 'Only the platform admin can add or change an owner.'
      using errcode = '42501', hint = 'owner_role_super_admin_only';
  end if;
end;
$$;

revoke all on function private.check_club_side_change(uuid, uuid, public.org_role)
  from public, anon, authenticated;

create or replace function public.admin_add_org_member(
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
  v_super boolean := private.require_org_user_manager(p_org_id);
begin
  if p_role is null then
    raise exception 'Role is required.' using errcode = '22004';
  end if;
  if not v_super and p_role = 'owner' then
    raise exception 'Only the platform admin can add or change an owner.'
      using errcode = '42501', hint = 'owner_role_super_admin_only';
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

-- Fails fast before an invite is sent: permission, role and a free seat (the trigger still has
-- the final say when the row is inserted).
drop function public.admin_check_can_add_org_member(uuid);
create function public.admin_check_can_add_org_member(
  p_org_id uuid,
  p_role public.org_role default null
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_super boolean := private.require_org_user_manager(p_org_id);
  v_max integer;
begin
  if not v_super and p_role = 'owner' then
    raise exception 'Only the platform admin can add or change an owner.'
      using errcode = '42501', hint = 'owner_role_super_admin_only';
  end if;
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

create or replace function public.admin_set_org_member_role(
  p_org_id uuid,
  p_user_id uuid,
  p_role public.org_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_role is null then
    raise exception 'Role is required.' using errcode = '22004';
  end if;
  if not private.require_org_user_manager(p_org_id) then
    perform private.check_club_side_change(p_org_id, p_user_id, p_role);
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
create or replace function public.admin_set_org_member_status(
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
  if p_status is null then
    raise exception 'Status is required.' using errcode = '22004';
  end if;
  if not private.require_org_user_manager(p_org_id) then
    perform private.check_club_side_change(p_org_id, p_user_id, null);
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

revoke all on function public.admin_check_can_add_org_member(uuid, public.org_role) from public, anon;
grant execute on function public.admin_check_can_add_org_member(uuid, public.org_role) to authenticated;
