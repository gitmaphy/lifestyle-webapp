-- Session 017: membership entitlements. Free court hours (per sport, per club month) and
-- punch-card visits are used inside create_booking_group's transaction and given back when a
-- booking is cancelled before the cut-off, moved by the club or expires (ADR-021). Expiry
-- reminders 7 days before a membership ends.

------------------------------------------------------------------------------------------------
-- Usage ledger. One 'hours' row per booking (minutes covered for free); one 'visit' row per
-- reservation per club day for punch cards. Rows are never deleted: released_at gives back.
------------------------------------------------------------------------------------------------
create type public.entitlement_kind as enum ('hours', 'visit');

create table public.entitlement_usage (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  membership_id uuid not null references public.memberships (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  facility_type text not null,
  kind public.entitlement_kind not null,
  -- 'hours': first day of the club month; 'visit': the club day.
  period_start date not null,
  booking_group_id uuid not null,
  booking_id uuid references public.bookings (id) on delete cascade,
  minutes integer not null check (minutes >= 0),
  created_at timestamptz not null default now(),
  released_at timestamptz,
  foreign key (booking_group_id, org_id) references public.booking_groups (id, org_id) on delete cascade,
  check ((kind = 'hours') = (booking_id is not null)),
  check (kind = 'hours' or minutes = 0)
);
create unique index entitlement_usage_hours_once on public.entitlement_usage (booking_id)
  where kind = 'hours';
create unique index entitlement_usage_visit_once
  on public.entitlement_usage (membership_id, booking_group_id, period_start)
  where kind = 'visit' and released_at is null;
create index entitlement_usage_period on public.entitlement_usage (membership_id, facility_type, period_start)
  where released_at is null;
create trigger entitlement_usage_audit after insert or update or delete on public.entitlement_usage
  for each row execute function private.audit_row_change('id', '');

alter table public.entitlement_usage enable row level security;
revoke all on public.entitlement_usage from public, anon, authenticated;
grant select on public.entitlement_usage to authenticated;
create policy entitlement_usage_select on public.entitlement_usage for select to authenticated
  using (
    (user_id = (select auth.uid()) and public.is_org_member(org_id))
    or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
    or public.has_support_access(org_id)
  );

------------------------------------------------------------------------------------------------
-- apply_entitlements: called by create_booking_group right after a booking row is inserted.
-- Locks the membership row, so two bookings can never use the same free minutes. Returns the
-- booking's final price (free minutes taken off at the booking's own per-minute rate).
------------------------------------------------------------------------------------------------
create function private.apply_entitlements(p_booking_id uuid)
returns numeric
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_b public.bookings;
  v_type text;
  v_tz text;
  v_day date;
  v_month date;
  v_m public.memberships;
  v_free_hours numeric;
  v_used integer;
  v_minutes integer;
  v_free integer;
  v_price numeric(12, 2);
begin
  select * into v_b from public.bookings where id = p_booking_id;
  -- Walk-ins have no membership.
  if v_b.id is null or v_b.user_id is null then
    return v_b.price;
  end if;
  select f.facility_type, o.timezone into v_type, v_tz
  from public.resources r
  join public.facilities f on f.id = r.facility_id
  join public.organizations o on o.id = r.org_id
  where r.id = v_b.resource_id;
  v_day := (lower(v_b.during) at time zone v_tz)::date;
  v_month := date_trunc('month', v_day)::date;

  -- The membership that covers the booking's day and includes this sport.
  select m.* into v_m
  from public.memberships m
  where m.org_id = v_b.org_id and m.user_id = v_b.user_id and m.status = 'active'
    and v_day between m.starts_on and m.ends_on
    and exists (select 1 from public.membership_plan_features pf
                where pf.plan_id = m.plan_id and pf.facility_type = v_type)
  for update;
  if v_m.id is null then
    return v_b.price;
  end if;

  -- Punch card: one visit per reservation per day, however long.
  if v_m.visits_left is not null and v_m.visits_left > 0
     and not exists (select 1 from public.entitlement_usage u
                     where u.membership_id = v_m.id and u.booking_group_id = v_b.booking_group_id
                       and u.period_start = v_day and u.kind = 'visit' and u.released_at is null) then
    update public.memberships set visits_left = visits_left - 1 where id = v_m.id;
    insert into public.entitlement_usage (org_id, membership_id, user_id, facility_type, kind,
                                          period_start, booking_group_id, minutes)
    values (v_b.org_id, v_m.id, v_b.user_id, v_type, 'visit', v_day, v_b.booking_group_id, 0);
  end if;

  -- Free hours for this sport in the booking's club month; used first, the rest is charged.
  select pf.free_hours into v_free_hours from public.membership_plan_features pf
  where pf.plan_id = v_m.plan_id and pf.facility_type = v_type;
  if coalesce(v_free_hours, 0) <= 0 then
    return v_b.price;
  end if;
  select coalesce(sum(u.minutes), 0) into v_used from public.entitlement_usage u
  where u.membership_id = v_m.id and u.facility_type = v_type and u.kind = 'hours'
    and u.period_start = v_month and u.released_at is null;
  v_minutes := (extract(epoch from (upper(v_b.during) - lower(v_b.during))) / 60)::integer;
  v_free := least(greatest((v_free_hours * 60)::integer - v_used, 0), v_minutes);
  if v_free = 0 then
    return v_b.price;
  end if;
  v_price := round(v_b.price * (v_minutes - v_free) / v_minutes, 2);
  update public.bookings set price = v_price where id = v_b.id;
  insert into public.entitlement_usage (org_id, membership_id, user_id, facility_type, kind,
                                        period_start, booking_group_id, booking_id, minutes)
  values (v_b.org_id, v_m.id, v_b.user_id, v_type, 'hours', v_month, v_b.booking_group_id, v_b.id, v_free);
  return v_price;
end;
$$;
revoke all on function private.apply_entitlements(uuid) from public, anon, authenticated;

create or replace function public.create_booking_group(
  p_org_id uuid,
  p_items jsonb,
  p_user_id uuid default null,
  p_guest_name text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  -- Walk-ins have no account: the booking is for a named guest instead of a user.
  v_guest text := nullif(btrim(p_guest_name), '');
  v_user uuid := case when p_guest_name is null then coalesce(p_user_id, auth.uid()) end;
  v_org public.organizations;
  v_settings public.org_settings;
  v_group uuid := gen_random_uuid();
  v_total numeric(12, 2) := 0;
  v_item record;
  v_index integer := 0;
  v_facility public.facilities;
  v_during tstzrange;
  v_price numeric(12, 2);
  v_local_start timestamp;
  v_open time;
  v_minutes integer;
  v_status public.booking_status := 'confirmed';
  v_hold timestamptz;
  v_today date;
  v_dates date[] := '{}';
  v_day date;
  v_day_minutes integer;
  v_hint text;
  v_booking uuid;
begin
  if v_caller is null then
    raise exception 'Sign in to book.' using errcode = '42501';
  end if;
  select * into v_org from public.organizations where id = p_org_id;
  if v_org.id is null or not public.is_org_member(p_org_id) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if not public.org_is_active(p_org_id) then
    raise exception 'This club is temporarily unavailable.' using errcode = '42501', hint = 'org_inactive';
  end if;
  if p_guest_name is not null then
    if not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[]) then
      raise exception 'Only club staff can book walk-ins.' using errcode = '42501';
    end if;
    if p_user_id is not null then
      raise exception 'Book for a member or a walk-in, not both.' using errcode = '22023', hint = 'invalid_guest';
    end if;
    if v_guest is null or char_length(v_guest) > 80 then
      raise exception 'Enter the walk-in''s name (up to 80 characters).' using errcode = '22023', hint = 'invalid_guest';
    end if;
  else
    if v_user <> v_caller
       and not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[]) then
      raise exception 'You can only book for yourself.' using errcode = '42501';
    end if;
    if not exists (select 1 from public.org_members m
                   where m.org_id = p_org_id and m.user_id = v_user and m.status = 'active') then
      raise exception 'This person isn''t a member of the club.' using errcode = '42501', hint = 'not_member';
    end if;
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'Choose between 1 and 20 slots.' using errcode = '22023', hint = 'invalid_items';
  end if;

  select * into v_settings from public.org_settings where org_id = p_org_id;
  v_today := (now() at time zone v_org.timezone)::date;
  -- One booking group at a time per person and club, so the daily limit can't be beaten by
  -- booking in two tabs at once.
  perform pg_advisory_xact_lock(hashtextextended(p_org_id::text || ':' || coalesce(v_user, v_caller)::text, 0));
  -- Lock the courts in a fixed order (blocks lock them too; see check_block_free).
  perform 1 from public.resources r
  where r.org_id = p_org_id
    and r.id in (select (e ->> 'resource_id')::uuid from jsonb_array_elements(p_items) e)
  order by r.id for update;

  -- Pay at the club for now: bookings are confirmed straight away. Pending holds
  -- (pending_hold_minutes, expired by cron) start once online payment exists [Confirm ISS-004].
  v_hold := null;

  insert into public.booking_groups (id, org_id, user_id, guest_name, created_by, total, currency)
  values (v_group, p_org_id, v_user, v_guest, v_caller, 0, v_org.currency);

  for v_item in
    select (e ->> 'resource_id')::uuid as resource_id,
           (e ->> 'start')::timestamptz as starts,
           (e ->> 'end')::timestamptz as ends
    from jsonb_array_elements(p_items) e
  loop
    v_index := v_index + 1;
    if v_item.resource_id is null or v_item.starts is null or v_item.ends is null
       or v_item.ends <= v_item.starts then
      raise exception 'Slot % is incomplete.', v_index using errcode = '22023', hint = 'invalid_items';
    end if;
    v_during := tstzrange(v_item.starts, v_item.ends, '[)');

    select f.* into v_facility
    from public.resources r join public.facilities f on f.id = r.facility_id
    where r.id = v_item.resource_id and r.org_id = p_org_id and r.active and f.active
      and public.org_feature_enabled(p_org_id, f.facility_type);
    if v_facility.id is null then
      raise exception 'Slot % is on a court that isn''t available.', v_index
        using errcode = '22023', hint = 'unavailable';
    end if;

    -- Advance window: in the future, and no more than advance_days ahead (club dates).
    v_local_start := v_item.starts at time zone v_org.timezone;
    if v_item.starts <= now() then
      raise exception 'Slot % has already started.', v_index using errcode = '22023', hint = 'in_past';
    end if;
    if v_local_start::date > v_today + v_settings.advance_days then
      raise exception 'Slot % is more than % days ahead.', v_index, v_settings.advance_days
        using errcode = '22023', hint = 'beyond_window';
    end if;

    -- Whole slots from opening time (closed days fail in quote_price).
    select h.open_time into v_open from public.operating_hours h
    where h.facility_id = v_facility.id and h.weekday = extract(isodow from v_local_start);
    v_minutes := extract(epoch from (v_item.ends - v_item.starts))::integer / 60;
    if v_open is not null and (
         extract(epoch from (v_local_start::time - v_open))::integer % (v_facility.slot_minutes * 60) <> 0
         or v_minutes % v_facility.slot_minutes <> 0
         or extract(epoch from (v_item.ends - v_item.starts))::integer % 60 <> 0) then
      raise exception 'Slot % doesn''t match the % minute slots.', v_index, v_facility.slot_minutes
        using errcode = '22023', hint = 'not_slot_aligned';
    end if;

    if exists (select 1 from public.resource_blocks b
               where b.resource_id = v_item.resource_id and b.during && v_during) then
      raise exception 'Slot % is blocked.', v_index using errcode = '22023', hint = 'blocked';
    end if;

    begin
      v_price := public.quote_price(p_org_id, v_item.resource_id, v_during, v_user);
    exception when sqlstate '22023' then
      get stacked diagnostics v_hint = pg_exception_hint;
      raise exception 'Slot %: %', v_index, sqlerrm using errcode = '22023',
        hint = coalesce(nullif(v_hint, ''), 'unavailable');
    end;

    begin
      insert into public.bookings (org_id, booking_group_id, resource_id, user_id, during, status,
                                   price, currency, hold_expires_at, created_by)
      values (p_org_id, v_group, v_item.resource_id, v_user, v_during, v_status,
              v_price, v_org.currency, v_hold, v_caller)
      returning id into v_booking;
    exception when exclusion_violation then
      raise exception 'Slot % was just booked by someone else.', v_index
        using errcode = '23P01', hint = 'slot_taken';
    end;

    -- Session 017: free court hours and punch-card visits, in this same transaction.
    v_price := private.apply_entitlements(v_booking);
    v_total := v_total + v_price;
    v_day := v_local_start::date;
    if not v_day = any (v_dates) then
      v_dates := v_dates || v_day;
    end if;
  end loop;

  if cardinality(v_dates) > 1 and not v_settings.multi_day_enabled then
    raise exception 'This club takes bookings for one day at a time.'
      using errcode = '22023', hint = 'multi_day_off';
  end if;

  -- Daily limit per person, per club day, across all courts and sports [Confirm ISS-004].
  -- Walk-ins have no account to count against, so the limit is for members only.
  foreach v_day in array (case when v_user is null then '{}'::date[] else v_dates end) loop
    select coalesce(sum(extract(epoch from (upper(b.during) - lower(b.during))) / 60), 0)::integer
    into v_day_minutes
    from public.bookings b
    where b.org_id = p_org_id and b.user_id = v_user and b.status in ('pending', 'confirmed')
      and (lower(b.during) at time zone v_org.timezone)::date = v_day;
    if v_day_minutes > v_settings.max_hours_per_day * 60 then
      raise exception 'That''s more than % hours on %.', v_settings.max_hours_per_day, v_day
        using errcode = '22023', hint = 'over_daily_limit';
    end if;
  end loop;

  update public.booking_groups set total = v_total where id = v_group;
  return v_group;
end;
$$;

------------------------------------------------------------------------------------------------
-- Give back: a booking cancelled before the cut-off, moved by the club (cancel + rebook) or
-- expired. A late cancel keeps what it used. A punch-card visit comes back once no booking of
-- that reservation is left on that day.
------------------------------------------------------------------------------------------------
create function private.release_entitlements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cutoff integer;
  v_tz text;
  v_day date;
  v_visit public.entitlement_usage;
begin
  if old.status not in ('pending', 'confirmed') or new.status not in ('cancelled', 'expired') then
    return null;
  end if;
  if new.status = 'cancelled' and coalesce(current_setting('app.booking_move', true), '') <> 'on' then
    select s.cancel_cutoff_hours into v_cutoff from public.org_settings s where s.org_id = new.org_id;
    if coalesce(new.cancelled_at, now()) > lower(new.during) - make_interval(hours => coalesce(v_cutoff, 0)) then
      return null;
    end if;
  end if;

  update public.entitlement_usage set released_at = now()
  where booking_id = new.id and kind = 'hours' and released_at is null;

  select o.timezone into v_tz from public.organizations o where o.id = new.org_id;
  v_day := (lower(new.during) at time zone v_tz)::date;
  if not exists (select 1 from public.bookings b
                 where b.booking_group_id = new.booking_group_id and b.id <> new.id
                   and b.status in ('pending', 'confirmed')
                   and (lower(b.during) at time zone v_tz)::date = v_day) then
    for v_visit in
      update public.entitlement_usage set released_at = now()
      where booking_group_id = new.booking_group_id and period_start = v_day
        and kind = 'visit' and released_at is null
      returning *
    loop
      update public.memberships set visits_left = visits_left + 1
      where id = v_visit.membership_id and visits_left is not null;
    end loop;
  end if;
  return null;
end;
$$;
revoke all on function private.release_entitlements() from public, anon, authenticated;
create trigger bookings_release_entitlements after update of status on public.bookings
  for each row execute function private.release_entitlements();

------------------------------------------------------------------------------------------------
-- Member view: the current membership (or the next one) with free hours per sport this club
-- month. Only the caller's own rows (auth.uid()); definer because members can't read
-- organizations directly (ADR-008) and the club's time zone decides "this month".
------------------------------------------------------------------------------------------------
create function public.get_my_entitlements(p_org_id uuid)
returns table (
  membership_id uuid,
  plan_name text,
  plan_kind public.membership_plan_kind,
  starts_on date,
  ends_on date,
  status public.membership_status,
  visits_left integer,
  visits_total integer,
  facility_type text,
  free_minutes integer,
  used_minutes integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with today as (
    select (now() at time zone o.timezone)::date as d from public.organizations o where o.id = p_org_id
  ), current_m as (
    select m.* from public.memberships m, today t
    where m.org_id = p_org_id and m.user_id = (select auth.uid()) and m.status <> 'cancelled'
      and m.ends_on >= t.d and public.is_org_member(p_org_id)
    order by m.starts_on
    limit 1
  )
  select m.id, p.name, p.kind, m.starts_on, m.ends_on, m.status, m.visits_left, p.visits,
         pf.facility_type, (pf.free_hours * 60)::integer,
         coalesce((select sum(u.minutes) from public.entitlement_usage u, today t
                   where u.membership_id = m.id and u.facility_type = pf.facility_type
                     and u.kind = 'hours' and u.released_at is null
                     and u.period_start = date_trunc('month', t.d)::date), 0)::integer
  from current_m m
  join public.membership_plans p on p.id = m.plan_id
  join public.membership_plan_features pf on pf.plan_id = m.plan_id
  order by pf.facility_type;
$$;
revoke all on function public.get_my_entitlements(uuid) from public, anon;
grant execute on function public.get_my_entitlements(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Expiry reminder: 7 days before the end of a running membership that isn't followed by
-- another one. Daily; idempotent (one per membership).
------------------------------------------------------------------------------------------------
alter type public.notification_kind add value 'membership_expiring';
alter table public.notifications
  add column membership_id uuid references public.memberships (id) on delete cascade,
  drop constraint notifications_has_subject,
  add constraint notifications_has_subject
    check (booking_group_id is not null or booking_id is not null or membership_id is not null);
create unique index notifications_membership_once on public.notifications (membership_id)
  where membership_id is not null;

create function private.send_membership_expiry_reminders(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.notifications (org_id, user_id, kind, membership_id)
  select m.org_id, m.user_id, 'membership_expiring'::public.notification_kind, m.id
  from public.memberships m
  join public.organizations o on o.id = m.org_id and o.status = 'active'
  join public.org_members om on om.org_id = m.org_id and om.user_id = m.user_id and om.status = 'active'
  where m.status = 'active'
    and m.ends_on = (p_now at time zone o.timezone)::date + 7
    and not exists (select 1 from public.memberships n
                    where n.org_id = m.org_id and n.user_id = m.user_id and n.id <> m.id
                      and n.status <> 'cancelled' and n.starts_on = m.ends_on + 1)
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function private.send_membership_expiry_reminders(timestamptz) from public, anon, authenticated;
-- 01:00 UTC is 09:00 in Manila; clubs elsewhere get it at another hour the same day.
select cron.schedule('membership-expiry-reminders', '0 1 * * *', 'select private.send_membership_expiry_reminders()');

-- Notifications list: booking columns are null for membership reminders.
drop function public.get_my_notifications(uuid, integer);
create function public.get_my_notifications(p_org_id uuid default null, p_limit integer default 30)
returns table (
  id uuid,
  org_id uuid,
  kind public.notification_kind,
  created_at timestamptz,
  read_at timestamptz,
  resource_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  slot_count integer,
  by_staff boolean,
  plan_name text,
  ends_on date
)
language sql
stable
security invoker
set search_path = ''
as $$
  select n.id, n.org_id, n.kind, n.created_at, n.read_at,
         r.name, lower(b.during), upper(b.during), coalesce(s.slot_count, 0),
         coalesce(n.kind::text = 'booking_cancelled' and b.cancelled_by is distinct from b.user_id, false),
         p.name, m.ends_on
  from public.notifications n
  left join lateral (
    select count(*)::integer as slot_count,
           (array_agg(x.id order by lower(x.during), x.resource_id))[1] as first_id
    from public.bookings x
    where (n.booking_id is not null and x.id = n.booking_id)
       or (n.booking_id is null and n.booking_group_id is not null and x.booking_group_id = n.booking_group_id)
  ) s on n.membership_id is null
  left join public.bookings b on b.id = s.first_id
  left join public.resources r on r.id = b.resource_id
  left join public.memberships m on m.id = n.membership_id
  left join public.membership_plans p on p.id = m.plan_id
  where n.user_id = (select auth.uid())
    and (p_org_id is null or n.org_id = p_org_id)
    and (n.membership_id is not null or b.id is not null)
  order by n.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;
revoke all on function public.get_my_notifications(uuid, integer) from public, anon;
grant execute on function public.get_my_notifications(uuid, integer) to authenticated;
