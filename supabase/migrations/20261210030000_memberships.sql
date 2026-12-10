------------------------------------------------------------------------------------------------
-- Session 016: membership plans and memberships (ADR-020, ISS-006 answered 2026-12-10).
-- - Plan kinds: monthly, annual, day pass, punch card (visits + days valid).
-- - A plan covers sports (enabled features) with free court hours per month (used in 017).
-- - One price per plan in the club currency; a membership keeps the price it was sold at.
-- - Member price only with an active membership (replaces "any active role", ISS-017).
-- - Freeze adds the frozen days to the end date (later memberships move too).
-- Writes only through owner/admin RPCs; staff read; members read their own.
------------------------------------------------------------------------------------------------
create type public.membership_plan_kind as enum ('monthly', 'annual', 'day_pass', 'punch_card');
create type public.membership_status as enum ('active', 'frozen', 'cancelled');

create table public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  kind public.membership_plan_kind not null,
  price numeric(12, 2) not null check (price >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  visits integer check (visits between 1 and 1000),
  valid_days integer check (valid_days between 1 and 730),
  description text check (description is null or char_length(description) <= 300),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  -- Punch cards need a number of visits and how long they last; other kinds have neither.
  constraint membership_plans_punch_card check (
    (kind = 'punch_card') = (visits is not null and valid_days is not null)
    and (kind = 'punch_card' or (visits is null and valid_days is null))
  )
);
create index membership_plans_org on public.membership_plans (org_id);

create table public.membership_plan_features (
  plan_id uuid not null,
  org_id uuid not null,
  facility_type text not null,
  free_hours numeric(5, 1) not null default 0 check (free_hours between 0 and 744),
  primary key (plan_id, facility_type),
  foreign key (plan_id, org_id) references public.membership_plans (id, org_id) on delete cascade,
  foreign key (org_id, facility_type) references public.org_features (org_id, facility_type) on delete cascade
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  user_id uuid not null,
  plan_id uuid not null,
  starts_on date not null,
  ends_on date not null,
  status public.membership_status not null default 'active',
  frozen_on date,
  visits_left integer check (visits_left >= 0),
  price numeric(12, 2) not null check (price >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  created_by uuid references auth.users (id) on delete set null,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (org_id, user_id) references public.org_members (org_id, user_id) on delete cascade,
  foreign key (plan_id, org_id) references public.membership_plans (id, org_id) on delete cascade,
  check (ends_on >= starts_on),
  check ((status = 'frozen') = (frozen_on is not null)),
  -- One membership at a time per person and club.
  constraint memberships_no_overlap exclude using gist (
    org_id with =, user_id with =, daterange(starts_on, ends_on, '[]') with &&
  ) where (status <> 'cancelled')
);
create index memberships_org_user on public.memberships (org_id, user_id);

create trigger membership_plans_updated_at before update on public.membership_plans
  for each row execute function public.set_updated_at();
create trigger memberships_updated_at before update on public.memberships
  for each row execute function public.set_updated_at();
create trigger membership_plans_audit after insert or update or delete on public.membership_plans
  for each row execute function private.audit_row_change('id', '');
create trigger membership_plan_features_audit after insert or update or delete on public.membership_plan_features
  for each row execute function private.audit_row_change('plan_id,facility_type', '');
create trigger memberships_audit after insert or update or delete on public.memberships
  for each row execute function private.audit_row_change('id', '');

------------------------------------------------------------------------------------------------
-- RLS: read only. Staff (owner/admin/staff) read everything at their club; members read active
-- plans and their own memberships; super admin only during a logged support visit.
------------------------------------------------------------------------------------------------
alter table public.membership_plans enable row level security;
alter table public.membership_plan_features enable row level security;
alter table public.memberships enable row level security;
revoke all on public.membership_plans, public.membership_plan_features, public.memberships
  from public, anon, authenticated;
grant select on public.membership_plans, public.membership_plan_features, public.memberships
  to authenticated;

create policy membership_plans_select on public.membership_plans for select to authenticated
  using (
    public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
    or (active and public.is_org_member(org_id))
    or exists (select 1 from public.memberships m
               where m.plan_id = membership_plans.id and m.user_id = (select auth.uid()))
    or public.has_support_access(org_id)
  );
create policy membership_plan_features_select on public.membership_plan_features for select to authenticated
  using (exists (select 1 from public.membership_plans p where p.id = plan_id));
create policy memberships_select on public.memberships for select to authenticated
  using (
    (user_id = (select auth.uid()) and public.is_org_member(org_id))
    or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
    or public.has_support_access(org_id)
  );

------------------------------------------------------------------------------------------------
-- Helpers
------------------------------------------------------------------------------------------------
create function private.club_today(p_org_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone o.timezone)::date from public.organizations o where o.id = p_org_id;
$$;
revoke all on function private.club_today(uuid) from public, anon, authenticated;

-- Active on the club's today: not frozen or cancelled, within its dates, visits left.
create function public.has_active_membership(p_org_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null and exists (
    select 1 from public.memberships m
    where m.org_id = p_org_id and m.user_id = p_user_id and m.status = 'active'
      and private.club_today(p_org_id) between m.starts_on and m.ends_on
      and (m.visits_left is null or m.visits_left > 0)
  );
$$;
-- Internal: would otherwise tell anyone whether someone else is a member.
revoke all on function public.has_active_membership(uuid, uuid) from public, anon, authenticated;

-- ISS-017 / ISS-006: member price only with an active membership (on the club's today).
create or replace function private.price_audience_for(p_org_id uuid, p_user_id uuid)
returns public.price_audience
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.has_active_membership(p_org_id, p_user_id)
    then 'member'::public.price_audience
    else 'non_member'::public.price_audience end;
$$;

-- "From ₱X an hour": members see their own price; club staff see the member price (the
-- headline price in the console), whether or not they hold a membership themselves.
create or replace function public.get_facility_from_price(p_org_id uuid, p_facility_type text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select min(p.price_per_hour)
  from public.price_rules p
  join public.facilities f on f.id = p.facility_id
  where f.org_id = p_org_id and f.facility_type = p_facility_type and f.active
    and public.org_feature_enabled(p_org_id, p_facility_type)
    and p.audience = case
      when public.has_org_role(p_org_id, array['owner', 'admin', 'staff', 'coach']::public.org_role[])
        then 'member'::public.price_audience
      else private.price_audience_for(p_org_id, auth.uid()) end
    and (p.resource_id is null or exists (
      select 1 from public.resources r where r.id = p.resource_id and r.active));
$$;

create function private.require_membership_editor(p_org_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_org_id is null
     or not public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[])
     or not public.org_is_active(p_org_id) then
    raise exception 'Only the club''s owner or admins can change memberships.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_membership_editor(uuid) from public, anon, authenticated;

-- Last day of a membership of this plan starting on p_start.
create function private.membership_end(p_plan public.membership_plans, p_start date)
returns date
language sql
immutable
set search_path = ''
as $$
  select case p_plan.kind
    when 'monthly' then (p_start + interval '1 month')::date - 1
    when 'annual' then (p_start + interval '1 year')::date - 1
    when 'day_pass' then p_start
    when 'punch_card' then p_start + p_plan.valid_days - 1
  end;
$$;
revoke all on function private.membership_end(public.membership_plans, date) from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- Plans
------------------------------------------------------------------------------------------------
-- Create (p_plan_id null) or edit a plan. The kind is fixed once created. p_features:
-- [{"facility_type": "tennis", "free_hours": 4}], only enabled features. Errors 22023 with
-- hint invalid_plan / feature_off; 42501 not allowed.
create function public.save_membership_plan(
  p_org_id uuid,
  p_name text,
  p_kind public.membership_plan_kind,
  p_price numeric,
  p_features jsonb,
  p_plan_id uuid default null,
  p_visits integer default null,
  p_valid_days integer default null,
  p_description text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_plan public.membership_plans;
  v_id uuid;
  v_feature jsonb;
  v_type text;
  v_hours numeric;
begin
  perform private.require_membership_editor(p_org_id);
  if p_features is null or jsonb_typeof(p_features) <> 'array' or jsonb_array_length(p_features) = 0 then
    raise exception 'Choose at least one sport for this plan.' using errcode = '22023', hint = 'invalid_plan';
  end if;
  if p_price is null or p_price < 0 or p_price <> round(p_price, 2) then
    raise exception 'Enter a price of 0 or more, with up to 2 decimals.' using errcode = '22023', hint = 'invalid_plan';
  end if;

  if p_plan_id is null then
    insert into public.membership_plans (org_id, name, kind, price, currency, visits, valid_days, description)
    select p_org_id, btrim(p_name), p_kind, p_price, o.currency,
           case when p_kind = 'punch_card' then p_visits end,
           case when p_kind = 'punch_card' then p_valid_days end,
           nullif(btrim(coalesce(p_description, '')), '')
    from public.organizations o where o.id = p_org_id
    returning id into v_id;
  else
    select * into v_plan from public.membership_plans where id = p_plan_id and org_id = p_org_id for update;
    if v_plan.id is null then
      raise exception 'Plan not found.' using errcode = 'P0002';
    end if;
    if v_plan.kind <> p_kind then
      raise exception 'A plan''s type can''t change. Add a new plan instead.' using errcode = '22023', hint = 'invalid_plan';
    end if;
    update public.membership_plans
    set name = btrim(p_name),
        price = p_price,
        visits = case when p_kind = 'punch_card' then p_visits end,
        valid_days = case when p_kind = 'punch_card' then p_valid_days end,
        description = nullif(btrim(coalesce(p_description, '')), '')
    where id = p_plan_id;
    v_id := p_plan_id;
    delete from public.membership_plan_features where plan_id = v_id;
  end if;

  for v_feature in select * from jsonb_array_elements(p_features) loop
    v_type := v_feature ->> 'facility_type';
    v_hours := coalesce((v_feature ->> 'free_hours')::numeric, 0);
    if v_type is null or not public.org_feature_enabled(p_org_id, v_type) then
      raise exception 'Plans can only include sports that are turned on for this club.'
        using errcode = '22023', hint = 'feature_off';
    end if;
    insert into public.membership_plan_features (plan_id, org_id, facility_type, free_hours)
    values (v_id, p_org_id, v_type, v_hours);
  end loop;
  return v_id;
exception
  when check_violation or not_null_violation or unique_violation then
    raise exception 'Some plan details weren''t accepted. Check them and try again.'
      using errcode = '22023', hint = 'invalid_plan';
end;
$$;
revoke all on function public.save_membership_plan(uuid, text, public.membership_plan_kind, numeric, jsonb, uuid, integer, integer, text) from public, anon;
grant execute on function public.save_membership_plan(uuid, text, public.membership_plan_kind, numeric, jsonb, uuid, integer, integer, text) to authenticated;

-- Archive (hide from sale) or restore a plan. Existing memberships are untouched.
create function public.set_membership_plan_active(p_plan_id uuid, p_active boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select org_id into v_org from public.membership_plans where id = p_plan_id;
  perform private.require_membership_editor(v_org);
  update public.membership_plans set active = coalesce(p_active, active) where id = p_plan_id;
end;
$$;
revoke all on function public.set_membership_plan_active(uuid, boolean) from public, anon;
grant execute on function public.set_membership_plan_active(uuid, boolean) to authenticated;

------------------------------------------------------------------------------------------------
-- Memberships
------------------------------------------------------------------------------------------------
create function private.insert_membership(
  p_org_id uuid,
  p_user_id uuid,
  p_plan public.membership_plans,
  p_start date
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.memberships (org_id, user_id, plan_id, starts_on, ends_on, visits_left, price, currency, created_by)
  values (p_org_id, p_user_id, p_plan.id, p_start, private.membership_end(p_plan, p_start),
          p_plan.visits, p_plan.price, p_plan.currency, auth.uid())
  returning id into v_id;
  return v_id;
exception
  when exclusion_violation then
    raise exception 'This member already has a membership on some of these dates. Renew it, or cancel it first.'
      using errcode = '23P01', hint = 'overlap';
end;
$$;
revoke all on function private.insert_membership(uuid, uuid, public.membership_plans, date) from public, anon, authenticated;

-- Sell a plan to someone at the club. Start: up to 31 days back, up to a year ahead.
create function public.assign_membership(p_org_id uuid, p_user_id uuid, p_plan_id uuid, p_starts_on date)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_plan public.membership_plans;
  v_today date;
begin
  perform private.require_membership_editor(p_org_id);
  if not exists (
    select 1 from public.org_members m
    where m.org_id = p_org_id and m.user_id = p_user_id and m.status = 'active'
  ) then
    raise exception 'This person isn''t an active member of the club.' using errcode = 'P0002';
  end if;
  select * into v_plan from public.membership_plans where id = p_plan_id and org_id = p_org_id;
  if v_plan.id is null or not v_plan.active then
    raise exception 'This plan isn''t on sale.' using errcode = '22023', hint = 'plan_inactive';
  end if;
  v_today := private.club_today(p_org_id);
  if p_starts_on is null or p_starts_on < v_today - 31 or p_starts_on > v_today + 365 then
    raise exception 'Choose a start date from a month ago to a year ahead.' using errcode = '22023', hint = 'invalid_start';
  end if;
  return private.insert_membership(p_org_id, p_user_id, v_plan, p_starts_on);
end;
$$;
revoke all on function public.assign_membership(uuid, uuid, uuid, date) from public, anon;
grant execute on function public.assign_membership(uuid, uuid, uuid, date) to authenticated;

-- Renew: the same plan at its current price, from the day after this one ends (or today if
-- it has already ended).
create function public.renew_membership(p_membership_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.memberships;
  v_plan public.membership_plans;
begin
  select * into v_m from public.memberships where id = p_membership_id;
  perform private.require_membership_editor(v_m.org_id);
  if v_m.status = 'cancelled' then
    raise exception 'A cancelled membership can''t be renewed. Sell a new plan instead.' using errcode = '22023', hint = 'not_active';
  end if;
  select * into v_plan from public.membership_plans where id = v_m.plan_id;
  if not v_plan.active then
    raise exception 'This plan isn''t on sale.' using errcode = '22023', hint = 'plan_inactive';
  end if;
  return private.insert_membership(v_m.org_id, v_m.user_id, v_plan,
    greatest(v_m.ends_on + 1, private.club_today(v_m.org_id)));
end;
$$;
revoke all on function public.renew_membership(uuid) from public, anon;
grant execute on function public.renew_membership(uuid) to authenticated;

-- Freeze a running monthly or annual membership from today.
create function public.freeze_membership(p_membership_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.memberships;
  v_kind public.membership_plan_kind;
  v_today date;
begin
  select * into v_m from public.memberships where id = p_membership_id for update;
  perform private.require_membership_editor(v_m.org_id);
  select kind into v_kind from public.membership_plans where id = v_m.plan_id;
  v_today := private.club_today(v_m.org_id);
  if v_kind not in ('monthly', 'annual') then
    raise exception 'Only monthly and annual memberships can be frozen.' using errcode = '22023', hint = 'cannot_freeze';
  end if;
  if v_m.status <> 'active' or v_today not between v_m.starts_on and v_m.ends_on then
    raise exception 'Only a running membership can be frozen.' using errcode = '22023', hint = 'cannot_freeze';
  end if;
  update public.memberships set status = 'frozen', frozen_on = v_today where id = p_membership_id;
end;
$$;
revoke all on function public.freeze_membership(uuid) from public, anon;
grant execute on function public.freeze_membership(uuid) to authenticated;

-- Unfreeze: the frozen days are added to the end date; later memberships move by the same.
create function public.unfreeze_membership(p_membership_id uuid)
returns date
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.memberships;
  v_days integer;
  v_later record;
begin
  select * into v_m from public.memberships where id = p_membership_id for update;
  perform private.require_membership_editor(v_m.org_id);
  if v_m.status <> 'frozen' then
    raise exception 'This membership isn''t frozen.' using errcode = '22023', hint = 'not_frozen';
  end if;
  v_days := greatest(private.club_today(v_m.org_id) - v_m.frozen_on, 0);
  -- Latest first, so nothing overlaps on the way.
  for v_later in
    select id from public.memberships
    where org_id = v_m.org_id and user_id = v_m.user_id and status <> 'cancelled'
      and starts_on > v_m.ends_on
    order by starts_on desc
    for update
  loop
    update public.memberships
    set starts_on = starts_on + v_days, ends_on = ends_on + v_days
    where id = v_later.id;
  end loop;
  update public.memberships
  set status = 'active', frozen_on = null, ends_on = ends_on + v_days
  where id = p_membership_id
  returning ends_on into v_m.ends_on;
  return v_m.ends_on;
end;
$$;
revoke all on function public.unfreeze_membership(uuid) from public, anon;
grant execute on function public.unfreeze_membership(uuid) to authenticated;

-- Cancel at once. No refunds until payments (session 018).
create function public.cancel_membership(p_membership_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.memberships;
begin
  select * into v_m from public.memberships where id = p_membership_id for update;
  perform private.require_membership_editor(v_m.org_id);
  if v_m.status = 'cancelled' then
    raise exception 'This membership is already cancelled.' using errcode = '22023', hint = 'not_active';
  end if;
  update public.memberships
  set status = 'cancelled', frozen_on = null, cancelled_at = now(), cancelled_by = auth.uid()
  where id = p_membership_id;
end;
$$;
revoke all on function public.cancel_membership(uuid) from public, anon;
grant execute on function public.cancel_membership(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Staff views
------------------------------------------------------------------------------------------------
-- Everyone at the club with their current (or next, else latest) membership. State:
-- active, frozen, upcoming, expired, used_up, cancelled or none. Owner/admin/staff only.
create function public.staff_list_members(p_org_id uuid)
returns table (
  user_id uuid,
  full_name text,
  email text,
  role public.org_role,
  membership_id uuid,
  plan_name text,
  plan_kind public.membership_plan_kind,
  starts_on date,
  ends_on date,
  state text,
  visits_left integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  if not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[])
     and not public.has_support_access(p_org_id) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  v_today := private.club_today(p_org_id);
  return query
  select om.user_id, coalesce(nullif(p.full_name, ''), 'Member')::text, u.email::text, om.role,
         m.id, pl.name, pl.kind, m.starts_on, m.ends_on,
         case
           when m.id is null then 'none'
           when m.status = 'cancelled' then 'cancelled'
           when m.status = 'frozen' then 'frozen'
           when m.starts_on > v_today then 'upcoming'
           when m.ends_on < v_today then 'expired'
           when m.visits_left = 0 then 'used_up'
           else 'active'
         end,
         m.visits_left
  from public.org_members om
  join auth.users u on u.id = om.user_id
  left join public.profiles p on p.id = om.user_id
  left join lateral (
    select x.* from public.memberships x
    where x.org_id = om.org_id and x.user_id = om.user_id
    order by (x.status <> 'cancelled' and x.ends_on >= v_today) desc,
             case when x.status <> 'cancelled' and x.ends_on >= v_today then x.starts_on end asc,
             x.ends_on desc, x.created_at desc
    limit 1
  ) m on true
  left join public.membership_plans pl on pl.id = m.plan_id
  where om.org_id = p_org_id and om.status = 'active'
  order by 2;
end;
$$;
revoke all on function public.staff_list_members(uuid) from public, anon;
grant execute on function public.staff_list_members(uuid) to authenticated;

-- One person's memberships, newest first (owner/admin/staff, or the person themself).
create function public.get_member_memberships(p_org_id uuid, p_user_id uuid)
returns table (
  id uuid,
  plan_id uuid,
  plan_name text,
  plan_kind public.membership_plan_kind,
  starts_on date,
  ends_on date,
  status public.membership_status,
  frozen_on date,
  visits_left integer,
  price numeric,
  currency text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.id, m.plan_id, pl.name, pl.kind, m.starts_on, m.ends_on, m.status, m.frozen_on,
         m.visits_left, m.price, m.currency::text
  from public.memberships m
  join public.membership_plans pl on pl.id = m.plan_id
  where m.org_id = p_org_id and m.user_id = p_user_id
  order by m.starts_on desc, m.created_at desc;
$$;
revoke all on function public.get_member_memberships(uuid, uuid) from public, anon;
grant execute on function public.get_member_memberships(uuid, uuid) to authenticated;
