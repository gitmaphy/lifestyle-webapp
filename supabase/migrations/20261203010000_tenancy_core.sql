-- Session 002: tenancy core (ADR-001) and company access rules (ADR-005, CLAUDE.md §2.7).
-- Default deny: RLS on every table, explicit policies only. Helpers are security definer with an
-- empty search_path, so every object is schema-qualified.

------------------------------------------------------------------------------------------------
-- Private schema: internal helpers that the API must never expose.
------------------------------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- Types
------------------------------------------------------------------------------------------------
create type public.org_role as enum ('owner', 'admin', 'staff', 'coach', 'member');
create type public.org_member_status as enum ('active', 'inactive');
create type public.org_status as enum ('active', 'suspended', 'archived');

------------------------------------------------------------------------------------------------
-- Platform tables (no org_id: platform-global, documented in schema.md)
------------------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 32),
  avatar_url text check (char_length(avatar_url) <= 2048),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.facility_types (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,31}$'),
  name text not null check (char_length(name) between 1 and 60),
  config jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.facility_types (key, name, sort_order) values
  ('gym', 'Gym', 10),
  ('tennis', 'Tennis', 20),
  ('pickleball', 'Pickleball', 30);

------------------------------------------------------------------------------------------------
-- Tenant tables
------------------------------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  name text not null check (char_length(name) between 1 and 120),
  status public.org_status not null default 'active',
  paid_until date,
  timezone text not null default 'Asia/Manila',
  currency char(3) not null default 'PHP' check (currency ~ '^[A-Z]{3}$'),
  -- ADR-005: null = unlimited [Confirm ISS-009]; otherwise at least 1.
  max_users integer check (max_users is null or max_users > 0),
  -- Bumped by the user-limit trigger so concurrent seat changes conflict at any isolation level.
  seat_version bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.org_members (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_role not null,
  status public.org_member_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index org_members_user_id_idx on public.org_members (user_id);

create table public.org_features (
  org_id uuid not null references public.organizations (id) on delete cascade,
  facility_type text not null references public.facility_types (key),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (org_id, facility_type)
);

------------------------------------------------------------------------------------------------
-- updated_at maintenance
------------------------------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Timezone must be a real IANA name (CLAUDE.md §7.4: DB constraints are the last line of defence).
create function private.validate_org_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = new.timezone) then
    raise exception 'Unknown timezone "%".', new.timezone using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger organizations_validate_timezone
  before insert or update of timezone on public.organizations
  for each row execute function private.validate_org_timezone();

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger organizations_set_updated_at
  before update of slug, name, status, paid_until, timezone, currency, max_users
  on public.organizations
  for each row execute function public.set_updated_at();
create trigger org_members_set_updated_at before update on public.org_members
  for each row execute function public.set_updated_at();
create trigger org_features_set_updated_at before update on public.org_features
  for each row execute function public.set_updated_at();

------------------------------------------------------------------------------------------------
-- RLS helpers (security definer, empty search_path)
------------------------------------------------------------------------------------------------

-- Super admin powers require a platform_admins row AND an MFA-verified session (aal2).
create function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins pa where pa.user_id = auth.uid())
     and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

create function public.org_role(p_org_id uuid)
returns public.org_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.org_members m
  where m.org_id = p_org_id and m.user_id = auth.uid() and m.status = 'active';
$$;

create function public.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.org_role(p_org_id) is not null;
$$;

create function public.has_org_role(p_org_id uuid, p_roles public.org_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.org_role(p_org_id) = any (p_roles), false);
$$;

create function public.org_is_active(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Answers only for the caller's own companies, so it never reveals another company's state.
  select (public.is_super_admin() or public.is_org_member(p_org_id))
     and exists (select 1 from public.organizations o where o.id = p_org_id and o.status = 'active');
$$;

-- ADR-005: a feature is usable only when the super admin enabled it for the company and the
-- facility type itself is active on the platform.
create function public.org_feature_enabled(p_org_id uuid, p_facility_type text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Answers only for the caller's own companies, so it never reveals another company's features.
  select (public.is_super_admin() or public.is_org_member(p_org_id))
     and exists (
       select 1
       from public.org_features f
       join public.facility_types t on t.key = f.facility_type
       where f.org_id = p_org_id and f.facility_type = p_facility_type and f.enabled and t.active
     );
$$;

-- ADR-005 / ISS-009: the single place that decides who counts toward max_users.
-- Default until confirmed: every active member of any role counts.
create function private.org_counted_user_total(p_org_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.org_members m
  where m.org_id = p_org_id and m.status = 'active';
$$;

revoke all on function public.is_super_admin() from public, anon;
revoke all on function public.org_role(uuid) from public, anon;
revoke all on function public.is_org_member(uuid) from public, anon;
revoke all on function public.has_org_role(uuid, public.org_role[]) from public, anon;
revoke all on function public.org_is_active(uuid) from public, anon;
revoke all on function public.org_feature_enabled(uuid, text) from public, anon;
revoke all on function private.org_counted_user_total(uuid) from public, anon, authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.org_role(uuid) to authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, public.org_role[]) to authenticated;
grant execute on function public.org_is_active(uuid) to authenticated;
grant execute on function public.org_feature_enabled(uuid, text) to authenticated;

------------------------------------------------------------------------------------------------
-- ADR-005: max_users enforced in the database
------------------------------------------------------------------------------------------------
create function public.enforce_org_user_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max integer;
  v_total integer;
begin
  -- Only rows that add an active seat need checking.
  if new.status <> 'active' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'active' and old.org_id = new.org_id then
    return new;
  end if;

  -- Lock the company row so concurrent adds to the same company run one at a time.
  select o.max_users into v_max
  from public.organizations o
  where o.id = new.org_id
  for update;

  if v_max is null then
    return new;
  end if;

  -- Writing the locked row makes a concurrent REPEATABLE READ / SERIALIZABLE writer fail with a
  -- serialization error instead of counting from a stale snapshot.
  update public.organizations o set seat_version = o.seat_version + 1 where o.id = new.org_id;

  v_total := private.org_counted_user_total(new.org_id);
  if v_total >= v_max then
    raise exception 'This company has reached its limit of % users.', v_max
      using errcode = 'P0001', hint = 'org_user_limit_reached';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_org_user_limit() from public, anon, authenticated;

create trigger org_members_enforce_user_limit
  before insert or update of status, org_id on public.org_members
  for each row execute function public.enforce_org_user_limit();

------------------------------------------------------------------------------------------------
-- New auth user → profile row
------------------------------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

------------------------------------------------------------------------------------------------
-- Grants: anon gets nothing; authenticated gets table privileges, RLS decides rows.
------------------------------------------------------------------------------------------------
revoke all on public.profiles, public.platform_admins, public.facility_types,
  public.organizations, public.org_members, public.org_features from anon;

alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.facility_types enable row level security;
alter table public.organizations enable row level security;
alter table public.org_members enable row level security;
alter table public.org_features enable row level security;

------------------------------------------------------------------------------------------------
-- Policies
------------------------------------------------------------------------------------------------

-- profiles: own row; staff of a shared company can read; super admin all.
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_super_admin()
    or exists (
      select 1
      from public.org_members target
      where target.user_id = profiles.id
        and target.status = 'active'
        and public.has_org_role(target.org_id, array['owner', 'admin', 'staff']::public.org_role[])
    )
  );
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());
create policy profiles_update_super_admin on public.profiles for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- platform_admins: visible to the admin themself; written only by the service role / SQL.
create policy platform_admins_select_self on public.platform_admins for select to authenticated
  using (user_id = auth.uid());

-- facility_types: platform catalogue; everyone signed in reads, super admin writes.
create policy facility_types_select on public.facility_types for select to authenticated
  using (true);
create policy facility_types_write on public.facility_types for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- organizations (CLAUDE.md §5.4): owner/admin read their company row (incl. paid_until, max_users);
-- staff, coaches and members get only safe fields through public.my_orgs(). Only super admin writes.
create policy organizations_select on public.organizations for select to authenticated
  using (
    public.is_super_admin()
    or public.has_org_role(id, array['owner', 'admin']::public.org_role[])
  );
create policy organizations_insert on public.organizations for insert to authenticated
  with check (public.is_super_admin());
create policy organizations_update on public.organizations for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());
create policy organizations_delete on public.organizations for delete to authenticated
  using (public.is_super_admin());

-- org_members (ADR-005): owner/admin/staff read their company's users, others their own row;
-- only super admin inserts, updates or deletes.
create policy org_members_select on public.org_members for select to authenticated
  using (
    public.is_super_admin()
    or user_id = auth.uid()
    or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
  );
create policy org_members_insert on public.org_members for insert to authenticated
  with check (public.is_super_admin());
create policy org_members_update on public.org_members for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());
create policy org_members_delete on public.org_members for delete to authenticated
  using (public.is_super_admin());

-- org_features (ADR-005): owner/admin/staff read; coaches and members get the enabled list through
-- public.my_orgs(). Super admin writes.
create policy org_features_select on public.org_features for select to authenticated
  using (
    public.is_super_admin()
    or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
  );
create policy org_features_insert on public.org_features for insert to authenticated
  with check (public.is_super_admin());
create policy org_features_update on public.org_features for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());
create policy org_features_delete on public.org_features for delete to authenticated
  using (public.is_super_admin());

------------------------------------------------------------------------------------------------
-- my_orgs(): the caller's companies with only the fields every role may see.
-- Used for routing, the company switcher and hiding disabled features. No billing or limit fields.
------------------------------------------------------------------------------------------------
create function public.my_orgs()
returns table (
  org_id uuid,
  slug text,
  name text,
  status public.org_status,
  timezone text,
  currency char(3),
  role public.org_role,
  enabled_features text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.id,
    o.slug,
    o.name,
    o.status,
    o.timezone,
    o.currency,
    m.role,
    coalesce(
      (select array_agg(f.facility_type order by t.sort_order)
       from public.org_features f
       join public.facility_types t on t.key = f.facility_type
       where f.org_id = o.id and f.enabled and t.active),
      array[]::text[]
    )
  from public.org_members m
  join public.organizations o on o.id = m.org_id
  where m.user_id = auth.uid() and m.status = 'active' and o.status <> 'archived'
  order by o.name;
$$;

revoke all on function public.my_orgs() from public, anon;
grant execute on function public.my_orgs() to authenticated;
