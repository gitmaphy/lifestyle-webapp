-- Session 020: gym check-in at the front desk. Defaults approved by Bryan 2026-12-10: find the
-- member by name or email (no QR); an active membership that includes the gym; a punch card
-- uses one visit per check-in; one check-in per member per club day. Gated by the gym feature.

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null,
  membership_id uuid not null,
  -- The club's calendar day (its time zone), for "once a day" and today's count.
  check_in_date date not null,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid not null references auth.users (id) on delete restrict,
  foreign key (org_id, user_id) references public.org_members (org_id, user_id) on delete cascade,
  foreign key (membership_id, org_id) references public.memberships (id, org_id) on delete cascade,
  unique (org_id, user_id, check_in_date)
);
create index check_ins_today_idx on public.check_ins (org_id, check_in_date, checked_in_at desc);
create trigger check_ins_audit after insert on public.check_ins
  for each row execute function private.audit_row_change('id', '');

alter table public.check_ins enable row level security;
revoke all on public.check_ins from anon, authenticated;
grant select on public.check_ins to authenticated;
-- Staff roles of a club with the gym on, a logged support visit, or the member's own (gym on).
create policy check_ins_select on public.check_ins for select to authenticated
using (
  public.has_support_access(org_id)
  or (
    public.org_feature_enabled(org_id, 'gym')
    and (
      public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
      or (user_id = (select auth.uid()) and public.is_org_member(org_id))
    )
  )
);

------------------------------------------------------------------------------------------------
-- Can this member check in today? reason is null when they can; otherwise one of
-- not_member, no_membership, not_started, frozen, expired, no_gym, no_visits, already_today.
------------------------------------------------------------------------------------------------
create function private.check_in_eligibility(p_org_id uuid, p_user_id uuid)
returns table (
  membership_id uuid,
  plan_name text,
  ends_on date,
  visits_left integer,
  checked_in_at timestamptz,
  reason text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := private.club_today(p_org_id);
  v_m public.memberships;
  v_plan text;
  v_gym boolean;
  v_at timestamptz;
begin
  if not exists (select 1 from public.org_members om
                 where om.org_id = p_org_id and om.user_id = p_user_id and om.status = 'active') then
    return query select null::uuid, null::text, null::date, null::integer, null::timestamptz, 'not_member'::text;
    return;
  end if;
  select c.checked_in_at into v_at from public.check_ins c
  where c.org_id = p_org_id and c.user_id = p_user_id and c.check_in_date = v_today;
  -- The membership covering today; else the next one; else the latest one.
  select * into v_m from public.memberships m
  where m.org_id = p_org_id and m.user_id = p_user_id and m.status <> 'cancelled'
  order by (v_today between m.starts_on and m.ends_on) desc, (m.starts_on > v_today) desc, m.ends_on desc
  limit 1;
  if v_m.id is null then
    return query select null::uuid, null::text, null::date, null::integer, v_at,
      case when v_at is not null then 'already_today' else 'no_membership' end;
    return;
  end if;
  select p.name into v_plan from public.membership_plans p where p.id = v_m.plan_id;
  v_gym := exists (select 1 from public.membership_plan_features f
                   where f.plan_id = v_m.plan_id and f.facility_type = 'gym');
  return query select v_m.id, v_plan, v_m.ends_on, v_m.visits_left, v_at,
    case
      when v_at is not null then 'already_today'
      when v_m.starts_on > v_today then 'not_started'
      when v_m.ends_on < v_today then 'expired'
      when v_m.status = 'frozen' then 'frozen'
      when not v_gym then 'no_gym'
      when v_m.visits_left is not null and v_m.visits_left < 1 then 'no_visits'
    end;
end;
$$;
revoke all on function private.check_in_eligibility(uuid, uuid) from public, anon, authenticated;

create function private.require_check_in_staff(p_org_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_org_id is null
     or not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[])
     or not public.org_is_active(p_org_id)
     or not public.org_feature_enabled(p_org_id, 'gym') then
    raise exception 'Only the club''s staff can check members in to the gym.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_check_in_staff(uuid) from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- staff_check_in_status: the result card before pressing Check in.
------------------------------------------------------------------------------------------------
create function public.staff_check_in_status(p_org_id uuid, p_user_id uuid)
returns table (
  plan_name text,
  ends_on date,
  visits_left integer,
  checked_in_at timestamptz,
  reason text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_check_in_staff(p_org_id);
  return query select e.plan_name, e.ends_on, e.visits_left, e.checked_in_at, e.reason
  from private.check_in_eligibility(p_org_id, p_user_id) e;
end;
$$;
revoke all on function public.staff_check_in_status(uuid, uuid) from public, anon;
grant execute on function public.staff_check_in_status(uuid, uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- check_in: owner, admin or front desk. Locks the membership (a punch-card visit is used once,
-- even when two desks press at the same time) and re-checks after the lock.
------------------------------------------------------------------------------------------------
create function public.check_in(p_org_id uuid, p_user_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_e record;
  v_id uuid;
begin
  perform private.require_check_in_staff(p_org_id);
  select * into v_e from private.check_in_eligibility(p_org_id, p_user_id);
  if v_e.membership_id is not null then
    perform 1 from public.memberships m where m.id = v_e.membership_id for update;
    select * into v_e from private.check_in_eligibility(p_org_id, p_user_id);
  end if;
  if v_e.reason is not null then
    raise exception 'This member can''t check in (%).', v_e.reason using errcode = '22023', hint = v_e.reason;
  end if;
  if v_e.visits_left is not null then
    update public.memberships set visits_left = visits_left - 1 where id = v_e.membership_id;
  end if;
  insert into public.check_ins (org_id, user_id, membership_id, check_in_date, checked_in_by)
  values (p_org_id, p_user_id, v_e.membership_id, private.club_today(p_org_id), auth.uid())
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'This member can''t check in (already_today).' using errcode = '22023', hint = 'already_today';
end;
$$;
revoke all on function public.check_in(uuid, uuid) from public, anon;
grant execute on function public.check_in(uuid, uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- staff_check_ins_today: today's check-ins (newest first) with names, for the front desk.
------------------------------------------------------------------------------------------------
create function public.staff_check_ins_today(p_org_id uuid)
returns table (check_in_id uuid, user_id uuid, full_name text, checked_in_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.has_support_access(p_org_id)
          or (public.org_feature_enabled(p_org_id, 'gym')
              and public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[]))) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  return query
  select c.id, c.user_id, coalesce(nullif(btrim(p.full_name), ''), 'Member'), c.checked_in_at
  from public.check_ins c
  left join public.profiles p on p.id = c.user_id
  where c.org_id = p_org_id and c.check_in_date = private.club_today(p_org_id)
  order by c.checked_in_at desc;
end;
$$;
revoke all on function public.staff_check_ins_today(uuid) from public, anon;
grant execute on function public.staff_check_ins_today(uuid) to authenticated;
