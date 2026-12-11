-- Session 025: platform dashboard and audit log viewer (ADR-028). Platform figures are for the
-- super admin only (MFA, via is_super_admin) and are aggregates: no member names. The audit log
-- viewer reads through the existing audit_log RLS (super admin: all; owner/admin: own club) and
-- leaves out free-text and personal fields from before/after values. MRR waits for ISS-005.

create function public.platform_overview()
returns table (
  org_id uuid,
  slug text,
  name text,
  status public.org_status,
  paid_until date,
  past_due boolean,
  users_active integer,
  max_users integer,
  enabled_features text[],
  bookings_today integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  return query
  select o.id, o.slug, o.name, o.status, o.paid_until,
         o.status = 'active' and o.paid_until is not null
           and o.paid_until < (now() at time zone o.timezone)::date,
         (select count(*)::integer from public.org_members m where m.org_id = o.id and m.status = 'active'),
         o.max_users,
         coalesce((select array_agg(f.facility_type order by f.facility_type) from public.org_features f
                   where f.org_id = o.id and f.enabled), '{}'),
         (select count(*)::integer from public.bookings b
          where b.org_id = o.id and b.status in ('pending', 'confirmed')
            and (lower(b.during) at time zone o.timezone)::date = (now() at time zone o.timezone)::date)
  from public.organizations o
  order by o.name;
end;
$$;
revoke all on function public.platform_overview() from public, anon;
grant execute on function public.platform_overview() to authenticated;

-- Newest first, keyset paging by id. Security invoker: audit_log RLS decides what is visible.
create function public.get_audit_log(
  p_org_id uuid default null,
  p_entity text default null,
  p_action text default null,
  p_since timestamptz default null,
  p_until timestamptz default null,
  p_before_id bigint default null,
  p_limit integer default 50
)
returns table (
  id bigint,
  org_id uuid,
  org_name text,
  actor_id uuid,
  actor_name text,
  action text,
  entity text,
  entity_id text,
  changed_fields text[],
  before jsonb,
  after jsonb,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.org_id, o.name, a.actor_id,
         -- First name only, and only where the reader may see that profile (RLS).
         nullif(split_part(btrim(p.full_name), ' ', 1), ''),
         a.action, a.entity, a.entity_id, a.changed_fields,
         a.before - r.hidden, a.after - r.hidden, a.created_at
  from public.audit_log a
  left join public.organizations o on o.id = a.org_id
  left join public.profiles p on p.id = a.actor_id
  -- Never shown in the viewer: names, contact details and free text people typed.
  cross join (select array['guest_name', 'full_name', 'display_name', 'phone', 'email', 'body', 'title',
                           'reference', 'reason', 'notes', 'description', 'bio', 'image_alt'] as hidden) r
  where (p_org_id is null or a.org_id = p_org_id)
    and (p_entity is null or a.entity = p_entity)
    and (p_action is null or a.action = p_action)
    and (p_since is null or a.created_at >= p_since)
    and (p_until is null or a.created_at < p_until)
    and (p_before_id is null or a.id < p_before_id)
  order by a.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_audit_log(uuid, text, text, timestamptz, timestamptz, bigint, integer) from public, anon;
grant execute on function public.get_audit_log(uuid, text, text, timestamptz, timestamptz, bigint, integer) to authenticated;
