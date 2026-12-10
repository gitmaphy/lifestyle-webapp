-- Session 011: booking engine (ADR-002, ADR-015). Bookings are created only by
-- create_booking_group, in one transaction, with the price from quote_price. Double booking is
-- impossible: the exclusion constraint refuses overlapping active bookings on a court.

create extension if not exists pg_cron;

create type public.booking_status as enum ('pending', 'confirmed', 'cancelled', 'expired');

create table public.booking_groups (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete restrict,
  created_by uuid not null references auth.users (id) on delete restrict,
  total numeric(12, 2) not null check (total >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  unique (id, org_id)
);
create index booking_groups_user_idx on public.booking_groups (org_id, user_id, created_at desc);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  booking_group_id uuid not null,
  resource_id uuid not null,
  user_id uuid not null references auth.users (id) on delete restrict,
  during tstzrange not null check (not isempty(during) and not lower_inf(during) and not upper_inf(during)),
  status public.booking_status not null,
  price numeric(12, 2) not null check (price >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- Only pending bookings hold a slot for a limited time.
  hold_expires_at timestamptz check (status <> 'pending' or hold_expires_at is not null),
  created_by uuid not null references auth.users (id) on delete restrict,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (booking_group_id, org_id) references public.booking_groups (id, org_id) on delete cascade,
  -- no action (checked at statement end) so deleting a whole company cascades cleanly.
  foreign key (resource_id, org_id) references public.resources (id, org_id),
  -- ADR-002: never two active bookings of one court at the same time.
  constraint bookings_no_overlap exclude using gist (resource_id with =, during with &&)
    where (status in ('pending', 'confirmed'))
);
create index bookings_org_during_idx on public.bookings using gist (org_id, during);
create index bookings_user_idx on public.bookings (org_id, user_id, lower(during));
create index bookings_pending_idx on public.bookings (hold_expires_at) where status = 'pending';

create trigger bookings_set_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();
create trigger booking_groups_audit after insert or update or delete on public.booking_groups
  for each row execute function private.audit_row_change('id', '');
create trigger bookings_audit after insert or update or delete on public.bookings
  for each row execute function private.audit_row_change('id', '');

------------------------------------------------------------------------------------------------
-- RLS: members read their own bookings; owner/admin/staff read the club's (feature on);
-- super admin only during a support visit (ADR-011). No direct writes: RPCs only.
------------------------------------------------------------------------------------------------
alter table public.booking_groups enable row level security;
alter table public.bookings enable row level security;

create policy booking_groups_select on public.booking_groups for select to authenticated
  using ((user_id = auth.uid() and public.is_org_member(org_id))
         or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
         or public.has_support_access(org_id));

create policy bookings_select on public.bookings for select to authenticated
  using (
    public.has_support_access(org_id)
    or (exists (select 1 from public.resources r where r.id = resource_id
                and public.facility_readable(r.facility_id))
        and ((user_id = auth.uid() and public.is_org_member(org_id))
             or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])))
  );

revoke all on public.booking_groups, public.bookings from anon, authenticated;
grant select on public.booking_groups, public.bookings to authenticated;

------------------------------------------------------------------------------------------------
-- Blocks can't cover active bookings (cancel those first). Both paths lock the court row, so a
-- block and a booking for the same court never pass their checks at the same time.
------------------------------------------------------------------------------------------------
create function private.check_block_free()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.resources where id = new.resource_id for update;
  if exists (select 1 from public.bookings b
             where b.resource_id = new.resource_id and b.status in ('pending', 'confirmed')
               and b.during && new.during) then
    raise exception 'This court has bookings at that time. Cancel them first.'
      using errcode = '23P01', hint = 'has_bookings';
  end if;
  return new;
end;
$$;
revoke all on function private.check_block_free() from public, anon, authenticated;
create trigger resource_blocks_check_free before insert or update of resource_id, during on public.resource_blocks
  for each row execute function private.check_block_free();

------------------------------------------------------------------------------------------------
-- create_booking_group
------------------------------------------------------------------------------------------------
-- p_items: [{"resource_id": "…", "start": "2027-01-11T09:00:00+08:00", "end": "…"}, …]
-- p_user_id: who the booking is for; null = the caller. Only owner/admin/staff book for others.
-- Price, status and the booking user come from the database, never from the client.
-- All or nothing (ADR-015 [Confirm ISS-004]): any failing item fails the whole group, and the
-- error hint says why, with the item number in the message detail.
create function public.create_booking_group(p_org_id uuid, p_items jsonb, p_user_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_user uuid := coalesce(p_user_id, auth.uid());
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
  if v_user <> v_caller
     and not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[]) then
    raise exception 'You can only book for yourself.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.org_members m
                 where m.org_id = p_org_id and m.user_id = v_user and m.status = 'active') then
    raise exception 'This person isn''t a member of the club.' using errcode = '42501', hint = 'not_member';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'Choose between 1 and 20 slots.' using errcode = '22023', hint = 'invalid_items';
  end if;

  select * into v_settings from public.org_settings where org_id = p_org_id;
  v_today := (now() at time zone v_org.timezone)::date;
  -- One booking group at a time per person and club, so the daily limit can't be beaten by
  -- booking in two tabs at once.
  perform pg_advisory_xact_lock(hashtextextended(p_org_id::text || ':' || v_user::text, 0));
  -- Lock the courts in a fixed order (blocks lock them too; see check_block_free).
  perform 1 from public.resources r
  where r.org_id = p_org_id
    and r.id in (select (e ->> 'resource_id')::uuid from jsonb_array_elements(p_items) e)
  order by r.id for update;

  -- Pay at the club for now: bookings are confirmed straight away. Pending holds
  -- (pending_hold_minutes, expired by cron) start once online payment exists [Confirm ISS-004].
  v_hold := null;

  insert into public.booking_groups (id, org_id, user_id, created_by, total, currency)
  values (v_group, p_org_id, v_user, v_caller, 0, v_org.currency);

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
  foreach v_day in array v_dates loop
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
revoke all on function public.create_booking_group(uuid, jsonb, uuid) from public, anon;
grant execute on function public.create_booking_group(uuid, jsonb, uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- get_availability: what's taken on a club day, without saying by whom.
------------------------------------------------------------------------------------------------
create function public.get_availability(p_org_id uuid, p_facility_type text, p_date date)
returns table (resource_id uuid, during tstzrange, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_day tstzrange;
begin
  if not (public.is_org_member(p_org_id) or public.has_support_access(p_org_id))
     or not public.org_feature_enabled(p_org_id, p_facility_type) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  select o.timezone into v_tz from public.organizations o where o.id = p_org_id;
  v_day := tstzrange(p_date::timestamp at time zone v_tz, (p_date + 1)::timestamp at time zone v_tz, '[)');
  return query
    select b.resource_id, b.during, 'booked'::text
    from public.bookings b
    join public.resources r on r.id = b.resource_id
    join public.facilities f on f.id = r.facility_id
    where b.org_id = p_org_id and f.facility_type = p_facility_type
      and b.status in ('pending', 'confirmed') and b.during && v_day
    union all
    select k.resource_id, k.during, 'blocked'::text
    from public.resource_blocks k
    join public.resources r on r.id = k.resource_id
    join public.facilities f on f.id = r.facility_id
    where k.org_id = p_org_id and f.facility_type = p_facility_type and k.during && v_day;
end;
$$;
revoke all on function public.get_availability(uuid, text, date) from public, anon;
grant execute on function public.get_availability(uuid, text, date) to authenticated;

------------------------------------------------------------------------------------------------
-- cancel_booking: members cancel their own before the cut-off; owner/admin/staff any time.
-- No refunds yet (nothing is paid online) [Confirm ISS-004].
------------------------------------------------------------------------------------------------
create function public.cancel_booking(p_booking_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_cutoff integer;
  v_staff boolean;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if v_booking.id is null or not public.is_org_member(v_booking.org_id) then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  v_staff := public.has_org_role(v_booking.org_id, array['owner', 'admin', 'staff']::public.org_role[]);
  if v_booking.user_id <> auth.uid() and not v_staff then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_active(v_booking.org_id) then
    raise exception 'This club is temporarily unavailable.' using errcode = '42501', hint = 'org_inactive';
  end if;
  if v_booking.status not in ('pending', 'confirmed') then
    raise exception 'This booking is already cancelled.' using errcode = '22023', hint = 'not_active';
  end if;
  if not v_staff then
    select s.cancel_cutoff_hours into v_cutoff from public.org_settings s where s.org_id = v_booking.org_id;
    if lower(v_booking.during) - make_interval(hours => v_cutoff) <= now() then
      raise exception 'It''s too late to cancel online. Contact the club.'
        using errcode = '22023', hint = 'past_cutoff';
    end if;
  end if;
  update public.bookings
  set status = 'cancelled', hold_expires_at = null, cancelled_at = now(), cancelled_by = auth.uid()
  where id = p_booking_id;
end;
$$;
revoke all on function public.cancel_booking(uuid) from public, anon;
grant execute on function public.cancel_booking(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Expiry of unpaid holds (every minute).
------------------------------------------------------------------------------------------------
create function private.expire_pending_bookings()
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with expired as (
    update public.bookings set status = 'expired', hold_expires_at = null
    where status = 'pending' and hold_expires_at <= now()
    returning 1
  )
  select count(*)::integer from expired;
$$;
revoke all on function private.expire_pending_bookings() from public, anon, authenticated;

select cron.schedule('expire-pending-bookings', '* * * * *', 'select private.expire_pending_bookings()');
