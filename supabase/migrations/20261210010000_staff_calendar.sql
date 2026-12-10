-- Session 014: staff bookings calendar, walk-ins, move.

------------------------------------------------------------------------------------------------
-- Walk-ins: a booking group is for a member (user_id) or for a named guest (guest_name), never
-- both. Only the guest's name is kept; staff see it, members never do.
------------------------------------------------------------------------------------------------
alter table public.booking_groups
  alter column user_id drop not null,
  add column guest_name text check (char_length(guest_name) between 1 and 80),
  add constraint booking_groups_member_or_guest check ((user_id is null) <> (guest_name is null));
alter table public.bookings alter column user_id drop not null;

------------------------------------------------------------------------------------------------
-- create_booking_group gains p_guest_name (staff only). Same rules for every booking: hours,
-- blocks, window, slot size, price from quote_price (walk-ins get the non-member price), all or
-- nothing. The member daily limit doesn't apply to walk-ins.
------------------------------------------------------------------------------------------------
drop function public.create_booking_group(uuid, jsonb, uuid);
create function public.create_booking_group(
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
              v_price, v_org.currency, v_hold, v_caller);
    exception when exclusion_violation then
      raise exception 'Slot % was just booked by someone else.', v_index
        using errcode = '23P01', hint = 'slot_taken';
    end;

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
revoke all on function public.create_booking_group(uuid, jsonb, uuid, text) from public, anon;
grant execute on function public.create_booking_group(uuid, jsonb, uuid, text) to authenticated;

------------------------------------------------------------------------------------------------
-- staff_get_booking_day: the member grid plus who booked (name or walk-in) and block reasons.
-- Owner, admin and front desk only; feature gate and membership checked by get_booking_day.
------------------------------------------------------------------------------------------------
create function public.staff_get_booking_day(p_org_id uuid, p_facility_type text, p_date date)
returns table (
  resource_id uuid,
  resource_name text,
  facility_id uuid,
  facility_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  state text,
  booking_id uuid,
  booked_for text,
  walk_in boolean,
  block_reason text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[]) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  return query
  select d.resource_id, d.resource_name, d.facility_id, d.facility_name, d.starts_at, d.ends_at,
         -- Staff see bookings in the past too; members only see "past".
         case when b.id is not null then 'booked' else d.state end,
         b.id,
         case when b.id is null then null
              else coalesce(g.guest_name, nullif(btrim(p.full_name), ''), 'Member') end,
         coalesce(g.guest_name is not null, false),
         bl.reason
  from public.get_booking_day(p_org_id, p_facility_type, p_date) d
  left join lateral (
    select x.id, x.user_id, x.booking_group_id from public.bookings x
    where x.resource_id = d.resource_id and x.status in ('pending', 'confirmed')
      and x.during && tstzrange(d.starts_at, d.ends_at, '[)')
    order by lower(x.during) limit 1
  ) b on true
  left join public.booking_groups g on g.id = b.booking_group_id
  left join public.profiles p on p.id = b.user_id
  left join lateral (
    select y.reason from public.resource_blocks y
    where y.resource_id = d.resource_id and y.during && tstzrange(d.starts_at, d.ends_at, '[)')
    limit 1
  ) bl on true
  order by d.starts_at, d.resource_name;
end;
$$;
revoke all on function public.staff_get_booking_day(uuid, text, date) from public, anon;
grant execute on function public.staff_get_booking_day(uuid, text, date) to authenticated;

------------------------------------------------------------------------------------------------
-- staff_find_members: active members of the club to book for, by name or email. Staff only.
------------------------------------------------------------------------------------------------
create function public.staff_find_members(p_org_id uuid, p_query text)
returns table (user_id uuid, full_name text, email text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_query text := btrim(coalesce(p_query, ''));
begin
  if not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[]) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if char_length(v_query) < 2 or char_length(v_query) > 80 then
    return;
  end if;
  return query
  select m.user_id, coalesce(nullif(btrim(p.full_name), ''), 'Member'), u.email::text
  from public.org_members m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.org_id = p_org_id and m.status = 'active'
    and (p.full_name ilike '%' || replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_') || '%'
         or u.email ilike '%' || replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_') || '%')
  order by 2
  limit 20;
end;
$$;
revoke all on function public.staff_find_members(uuid, text) from public, anon;
grant execute on function public.staff_find_members(uuid, text) to authenticated;

------------------------------------------------------------------------------------------------
-- staff_move_booking: move one booking to another court or time. Cancel + rebook in one
-- transaction: if the new slot fails any rule, nothing changes. The new slot is priced again.
------------------------------------------------------------------------------------------------
create function public.staff_move_booking(
  p_booking_id uuid,
  p_resource_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_guest text;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if v_booking.id is null
     or not public.has_org_role(v_booking.org_id, array['owner', 'admin', 'staff']::public.org_role[]) then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if v_booking.status not in ('pending', 'confirmed') then
    raise exception 'This booking is already cancelled.' using errcode = '22023', hint = 'not_active';
  end if;
  select g.guest_name into v_guest from public.booking_groups g where g.id = v_booking.booking_group_id;
  update public.bookings
  set status = 'cancelled', hold_expires_at = null, cancelled_at = now(), cancelled_by = auth.uid()
  where id = p_booking_id;
  return public.create_booking_group(
    v_booking.org_id,
    jsonb_build_array(jsonb_build_object('resource_id', p_resource_id, 'start', p_start, 'end', p_end)),
    v_booking.user_id,
    v_guest
  );
end;
$$;
revoke all on function public.staff_move_booking(uuid, uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.staff_move_booking(uuid, uuid, timestamptz, timestamptz) to authenticated;
