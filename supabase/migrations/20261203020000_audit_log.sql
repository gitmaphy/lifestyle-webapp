-- Session 005: append-only audit log (CLAUDE.md §7.4, session-005 prompt).
-- Records every privileged change to companies, their users and their features, plus super
-- admin support views. Nobody can change or delete a row once written.

------------------------------------------------------------------------------------------------
-- Table
------------------------------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  -- No foreign key: the record must outlive the company or user it describes.
  org_id uuid,
  actor_id uuid,
  action text not null check (action in ('insert', 'update', 'delete', 'support_view')),
  entity text not null check (char_length(entity) between 1 and 63),
  entity_id text,
  changed_fields text[] not null default '{}',
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

comment on table public.audit_log is
  'Append-only. Ids only, no personal data. Retention period [Confirm RA 10173, ISS-013].';

create index audit_log_org_created_idx on public.audit_log (org_id, created_at desc);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

------------------------------------------------------------------------------------------------
-- Append-only: block UPDATE, DELETE and TRUNCATE for every API role and for normal use by the
-- table owner and the service role. A superuser could still disable these triggers; that is an
-- operational control (no superuser access outside reviewed migrations). A retention job, if
-- ever approved, must be a reviewed migration.
------------------------------------------------------------------------------------------------
create function private.audit_log_is_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only' using errcode = 'P0001';
end;
$$;

create trigger audit_log_no_update_delete
  before update or delete on public.audit_log
  for each row execute function private.audit_log_is_append_only();

create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function private.audit_log_is_append_only();

------------------------------------------------------------------------------------------------
-- Who made the change: the signed-in user, or, for server code using the service role (which
-- has no user), the acting super admin set for the transaction with
--   select set_config('app.actor_id', '<user uuid>', true);
-- Edge Functions that change company data on someone's behalf must set it (session 007).
------------------------------------------------------------------------------------------------
create function private.audit_actor()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_claimed text := nullif(current_setting('app.actor_id', true), '');
begin
  if auth.uid() is not null then
    return auth.uid();
  end if;
  if v_claimed is not null and v_claimed ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return v_claimed::uuid;
  end if;
  return null;
end;
$$;

revoke all on function private.audit_actor() from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- Generic row-change trigger.
--   TG_ARGV[0]: comma-separated key column(s) for entity_id, e.g. 'id' or 'org_id,user_id'
--   TG_ARGV[1]: comma-separated columns to leave out of before/after (redaction), may be ''
-- Changes that only touch bookkeeping columns (updated_at, seat_version) are not recorded.
------------------------------------------------------------------------------------------------
create function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ignored constant text[] := array['updated_at', 'seat_version'];
  v_keys text[] := string_to_array(tg_argv[0], ',');
  v_redact text[] := coalesce(string_to_array(nullif(tg_argv[1], ''), ','), '{}');
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changed text[] := '{}';
  v_org uuid;
  v_entity_id text;
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(n.key order by n.key), '{}')
      into v_changed
    from jsonb_each(v_new) n
    where n.value is distinct from v_old -> n.key
      and n.key <> all (v_ignored);
    if cardinality(v_changed) = 0 then
      return null;
    end if;
  end if;

  v_org := case
    when tg_table_name = 'organizations' then (v_row ->> 'id')::uuid
    else (v_row ->> 'org_id')::uuid
  end;

  select string_agg(v_row ->> k, ':' order by ord)
    into v_entity_id
  from unnest(v_keys) with ordinality as t(k, ord);

  insert into public.audit_log (org_id, actor_id, action, entity, entity_id, changed_fields, before, after)
  values (
    v_org,
    private.audit_actor(),
    lower(tg_op),
    tg_table_name,
    v_entity_id,
    v_changed,
    v_old - v_redact,
    v_new - v_redact
  );
  return null;
end;
$$;

revoke all on function private.audit_row_change() from public, anon, authenticated;
revoke all on function private.audit_log_is_append_only() from public, anon, authenticated;

create trigger organizations_audit
  after insert or update or delete on public.organizations
  for each row execute function private.audit_row_change('id', '');

create trigger org_members_audit
  after insert or update or delete on public.org_members
  for each row execute function private.audit_row_change('org_id,user_id', '');

create trigger org_features_audit
  after insert or update or delete on public.org_features
  for each row execute function private.audit_row_change('org_id,facility_type', '');

------------------------------------------------------------------------------------------------
-- Support views (CLAUDE.md §2.1): the super admin records each read-only look at a company.
------------------------------------------------------------------------------------------------
create function public.log_support_view(p_org_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only the super admin can open a support view.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations o where o.id = p_org_id) then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;
  if char_length(coalesce(p_reason, '')) > 500 then
    raise exception 'Reason is too long.' using errcode = '22001';
  end if;
  -- One entry per support visit: repeat calls from the same admin within 5 minutes are skipped,
  -- so page reloads don't flood the company's audit log.
  if exists (
    select 1 from public.audit_log a
    where a.action = 'support_view' and a.org_id = p_org_id and a.actor_id = auth.uid()
      and a.created_at > now() - interval '5 minutes'
  ) then
    return;
  end if;
  insert into public.audit_log (org_id, actor_id, action, entity, entity_id, after)
  values (
    p_org_id, auth.uid(), 'support_view', 'organizations', p_org_id::text,
    case when p_reason is null then null else jsonb_build_object('reason', p_reason) end
  );
end;
$$;

revoke all on function public.log_support_view(uuid, text) from public, anon;
grant execute on function public.log_support_view(uuid, text) to authenticated;

------------------------------------------------------------------------------------------------
-- Access: read only. Super admin sees everything; owner/admin see their own company's rows.
-- No role may insert, update or delete through the API (rows come from the triggers above).
------------------------------------------------------------------------------------------------
revoke all on public.audit_log from anon;
revoke insert, update, delete, truncate on public.audit_log from authenticated;
alter table public.audit_log enable row level security;

create policy audit_log_select on public.audit_log for select to authenticated
  using (
    public.is_super_admin()
    or (org_id is not null and public.has_org_role(org_id, array['owner', 'admin']::public.org_role[]))
  );

-- Review fixes: the most privileged changes are audited too, and nothing but the definer
-- triggers/RPC can write audit rows (service_role included).
create trigger platform_admins_audit
  after insert or update or delete on public.platform_admins
  for each row execute function private.audit_row_change('user_id', '');

create trigger facility_types_audit
  after insert or update or delete on public.facility_types
  for each row execute function private.audit_row_change('key', '');

revoke insert, update, delete, truncate on public.audit_log from service_role;

-- A user's membership can't move between companies by editing org_id: that would hide the move
-- from the old company's audit log. Remove and add instead (both are audited).
create function private.org_members_org_id_is_fixed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.org_id is distinct from old.org_id or new.user_id is distinct from old.user_id then
    raise exception 'A membership cannot move to another company or user.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger org_members_org_id_fixed
  before update of org_id, user_id on public.org_members
  for each row execute function private.org_members_org_id_is_fixed();

-- TRUNCATE skips row triggers, so it would erase audited data without a trace: forbid it.
create function private.truncate_not_allowed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% cannot be truncated (audited table)', tg_table_name using errcode = 'P0001';
end;
$$;

create trigger organizations_no_truncate before truncate on public.organizations
  for each statement execute function private.truncate_not_allowed();
create trigger org_members_no_truncate before truncate on public.org_members
  for each statement execute function private.truncate_not_allowed();
create trigger org_features_no_truncate before truncate on public.org_features
  for each statement execute function private.truncate_not_allowed();
create trigger platform_admins_no_truncate before truncate on public.platform_admins
  for each statement execute function private.truncate_not_allowed();
create trigger facility_types_no_truncate before truncate on public.facility_types
  for each statement execute function private.truncate_not_allowed();

revoke all on function private.org_members_org_id_is_fixed() from public, anon, authenticated;
revoke all on function private.truncate_not_allowed() from public, anon, authenticated;
