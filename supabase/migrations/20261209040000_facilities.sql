-- Session 009: facilities, resources (courts, studios, areas) and maintenance blocks (ADR-013).
-- A facility belongs to one facility type the company has (org_features). Everything here is
-- hidden from and unwritable by company users while that feature is disabled; disabling never
-- deletes. What a type's resources are called and which attributes they have comes from
-- facility_types.config, so a new type (Badminton, Padel) is a catalogue row, not code.

------------------------------------------------------------------------------------------------
-- Facility type config: resource noun + attribute definitions.
------------------------------------------------------------------------------------------------
-- Shape: {"resource": {"singular": "Court", "plural": "Courts"},
--         "attributes": [{"key": "surface", "label": "Surface", "type": "select", "options": [...]},
--                        {"key": "indoor", "label": "Indoor", "type": "boolean"}]}
create function public.facility_type_config_valid(p_config jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  -- coalesce: a missing key makes the comparisons null, and a CHECK lets null pass.
  select coalesce(jsonb_typeof(p_config) = 'object'
     and jsonb_typeof(p_config -> 'resource' -> 'singular') = 'string'
     and jsonb_typeof(p_config -> 'resource' -> 'plural') = 'string'
     and jsonb_typeof(coalesce(p_config -> 'attributes', '[]'::jsonb)) = 'array'
     and not exists (
       select 1
       from jsonb_array_elements(coalesce(p_config -> 'attributes', '[]'::jsonb)) a
       where jsonb_typeof(a -> 'key') is distinct from 'string'
          or coalesce(a ->> 'key', '') !~ '^[a-z][a-z0-9_]{0,31}$'
          or jsonb_typeof(a -> 'label') is distinct from 'string'
          or coalesce(a ->> 'type', '') not in ('select', 'boolean')
          or ((a ->> 'type') = 'select' and (
                jsonb_typeof(a -> 'options') is distinct from 'array'
                or jsonb_array_length(a -> 'options') = 0
                or exists (select 1 from jsonb_array_elements(a -> 'options') o
                           where jsonb_typeof(o) <> 'string')))
     ), false);
$$;

update public.facility_types set config = case key
  when 'gym' then '{"resource": {"singular": "Area", "plural": "Areas"},
    "attributes": [{"key": "indoor", "label": "Indoor", "type": "boolean"}]}'::jsonb
  when 'tennis' then '{"resource": {"singular": "Court", "plural": "Courts"},
    "attributes": [{"key": "surface", "label": "Surface", "type": "select",
                    "options": ["Hard", "Clay", "Grass", "Artificial grass"]},
                   {"key": "indoor", "label": "Indoor", "type": "boolean"}]}'::jsonb
  when 'pickleball' then '{"resource": {"singular": "Court", "plural": "Courts"},
    "attributes": [{"key": "surface", "label": "Surface", "type": "select",
                    "options": ["Concrete", "Asphalt", "Sport tiles", "Wood"]},
                   {"key": "indoor", "label": "Indoor", "type": "boolean"}]}'::jsonb
  else config end;

-- Types without a resource noun get a generic one, so the check below holds for every row.
update public.facility_types
set config = jsonb_set(config, '{resource}', '{"singular": "Space", "plural": "Spaces"}'::jsonb)
where not (config ? 'resource');

alter table public.facility_types
  add constraint facility_types_config_valid check (public.facility_type_config_valid(config));

-- Resource attributes must match the type's definitions (unknown keys and values refused).
create function private.resource_attributes_valid(p_config jsonb, p_attributes jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_typeof(p_attributes) = 'object'
     and not exists (
       select 1
       from jsonb_each(p_attributes) given
       left join lateral (
         select a from jsonb_array_elements(coalesce(p_config -> 'attributes', '[]'::jsonb)) a
         where a ->> 'key' = given.key
       ) def on true
       where def.a is null
          or ((def.a ->> 'type') = 'boolean' and jsonb_typeof(given.value) <> 'boolean')
          or ((def.a ->> 'type') = 'select' and not (def.a -> 'options') @> jsonb_build_array(given.value))
     ), false);
$$;

------------------------------------------------------------------------------------------------
-- Tables
------------------------------------------------------------------------------------------------
create table public.facilities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  facility_type text not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  location text check (location is null or char_length(location) <= 160),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Only for a feature the company has (enabled at least once); org_features rows are never
  -- deleted by the app (disable = enabled false).
  foreign key (org_id, facility_type) references public.org_features (org_id, facility_type),
  unique (id, org_id)
);
create index facilities_org_type_idx on public.facilities (org_id, facility_type);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  facility_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  attributes jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Same company as its facility, always.
  foreign key (facility_id, org_id) references public.facilities (id, org_id) on delete cascade,
  unique (id, org_id)
);
create index resources_facility_idx on public.resources (facility_id, sort_order);
create unique index resources_active_name_idx on public.resources (facility_id, lower(btrim(name)))
  where active;

create table public.resource_blocks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  resource_id uuid not null,
  during tstzrange not null check (not isempty(during) and lower(during) is not null
                                   and upper(during) is not null),
  reason text not null check (char_length(btrim(reason)) between 1 and 120),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (resource_id, org_id) references public.resources (id, org_id) on delete cascade,
  -- Two blocks on one court never overlap (ADR-002 pattern).
  constraint resource_blocks_no_overlap exclude using gist (resource_id with =, during with &&)
);
create index resource_blocks_org_idx on public.resource_blocks (org_id);

create trigger facilities_set_updated_at before update on public.facilities
  for each row execute function public.set_updated_at();
create trigger resources_set_updated_at before update on public.resources
  for each row execute function public.set_updated_at();

-- Facility type can't change after creation (courts and prices depend on it).
create function private.facility_type_fixed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.facility_type <> old.facility_type or new.org_id <> old.org_id then
    raise exception 'A facility''s type and company can''t change.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger facilities_type_fixed before update on public.facilities
  for each row execute function private.facility_type_fixed();

create function private.check_resource_attributes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_config jsonb;
begin
  if tg_op = 'UPDATE' and new.facility_id <> old.facility_id then
    raise exception 'A court can''t move to another facility.' using errcode = '22023';
  end if;
  select t.config into v_config
  from public.facilities f join public.facility_types t on t.key = f.facility_type
  where f.id = new.facility_id;
  if not private.resource_attributes_valid(v_config, new.attributes) then
    raise exception 'These details don''t match this facility type.'
      using errcode = '22023', hint = 'invalid_attributes';
  end if;
  return new;
end;
$$;
revoke all on function private.check_resource_attributes() from public, anon, authenticated;
create trigger resources_check_attributes before insert or update on public.resources
  for each row execute function private.check_resource_attributes();

create trigger facilities_audit after insert or update or delete on public.facilities
  for each row execute function private.audit_row_change('id', '');
create trigger resources_audit after insert or update or delete on public.resources
  for each row execute function private.audit_row_change('id', '');
create trigger resource_blocks_audit after insert or update or delete on public.resource_blocks
  for each row execute function private.audit_row_change('id', '');

------------------------------------------------------------------------------------------------
-- Access helpers (definer, pinned search_path). Feature gate for everyone but the super admin.
------------------------------------------------------------------------------------------------
-- Readable: super admin (platform config); company members while the feature is enabled;
-- archived facilities only for owner/admin/staff.
create function public.facility_readable(p_facility_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.facilities f
    where f.id = p_facility_id
      and (public.is_super_admin()
           or (public.org_feature_enabled(f.org_id, f.facility_type)
               and (f.active or public.has_org_role(f.org_id, array['owner', 'admin', 'staff']::public.org_role[]))))
  );
$$;

-- Writable: owner/admin of an active company with the feature enabled.
create function public.facility_manageable(p_org_id uuid, p_facility_type text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[])
     and public.org_is_active(p_org_id)
     and public.org_feature_enabled(p_org_id, p_facility_type);
$$;

create function public.facility_manageable_by_id(p_facility_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.facilities f
    -- Courts and blocks of an archived facility are frozen until it is restored.
    where f.id = p_facility_id and f.active and public.facility_manageable(f.org_id, f.facility_type)
  );
$$;

create function public.resource_manageable(p_resource_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.resources r
    where r.id = p_resource_id and public.facility_manageable_by_id(r.facility_id)
  );
$$;

revoke all on function public.facility_readable(uuid) from public, anon;
revoke all on function public.facility_manageable(uuid, text) from public, anon;
revoke all on function public.facility_manageable_by_id(uuid) from public, anon;
revoke all on function public.resource_manageable(uuid) from public, anon;
grant execute on function public.facility_readable(uuid) to authenticated;
grant execute on function public.facility_manageable(uuid, text) to authenticated;
grant execute on function public.facility_manageable_by_id(uuid) to authenticated;
grant execute on function public.resource_manageable(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- RLS
------------------------------------------------------------------------------------------------
alter table public.facilities enable row level security;
alter table public.resources enable row level security;
alter table public.resource_blocks enable row level security;

create policy facilities_select on public.facilities for select to authenticated
  using (public.facility_readable(id));
create policy facilities_insert on public.facilities for insert to authenticated
  with check (public.facility_manageable(org_id, facility_type));
create policy facilities_update on public.facilities for update to authenticated
  using (public.facility_manageable(org_id, facility_type))
  with check (public.facility_manageable(org_id, facility_type));

create policy resources_select on public.resources for select to authenticated
  using (public.facility_readable(facility_id)
         and (active or public.is_super_admin()
              or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])));
create policy resources_insert on public.resources for insert to authenticated
  with check (public.facility_manageable_by_id(facility_id));
create policy resources_update on public.resources for update to authenticated
  using (public.facility_manageable_by_id(facility_id))
  with check (public.facility_manageable_by_id(facility_id));

-- Blocks (reasons are internal): owner/admin/staff read, owner/admin add and remove.
-- Members will see blocked slots through the availability RPC (session 011), never reasons.
create policy resource_blocks_select on public.resource_blocks for select to authenticated
  using (public.is_super_admin()
         or (public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
             and exists (select 1 from public.resources r
                         where r.id = resource_id and public.facility_readable(r.facility_id))));
create policy resource_blocks_insert on public.resource_blocks for insert to authenticated
  with check (public.resource_manageable(resource_id) and created_by = auth.uid());
create policy resource_blocks_delete on public.resource_blocks for delete to authenticated
  using (public.resource_manageable(resource_id));

-- No deletes of facilities or resources from the API (archive with active = false).
revoke all on public.facilities, public.resources, public.resource_blocks from anon, authenticated;
grant select on public.facilities, public.resources, public.resource_blocks to authenticated;
grant insert (id, org_id, facility_type, name, location) on public.facilities to authenticated;
grant update (name, location, active) on public.facilities to authenticated;
grant insert (id, org_id, facility_id, name, attributes, sort_order) on public.resources to authenticated;
grant update (name, attributes, sort_order, active) on public.resources to authenticated;
grant insert (org_id, resource_id, during, reason) on public.resource_blocks to authenticated;
grant delete on public.resource_blocks to authenticated;
