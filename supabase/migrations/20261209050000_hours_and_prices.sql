-- Session 010: opening hours, slot length and price rules. Prices are computed only here
-- (quote_price); the app never sends or stores a price it worked out itself (CLAUDE.md §5.2–5.3).
-- Days use ISO numbering: 1 = Monday … 7 = Sunday. Times are wall-clock times in the club's
-- time zone (organizations.timezone).

------------------------------------------------------------------------------------------------
-- Slot length per facility
------------------------------------------------------------------------------------------------
alter table public.facilities
  add column slot_minutes integer not null default 60 check (slot_minutes in (30, 60, 90, 120));
grant update (slot_minutes) on public.facilities to authenticated;

------------------------------------------------------------------------------------------------
-- Opening hours: one range per facility per day; no row = closed that day.
------------------------------------------------------------------------------------------------
create table public.operating_hours (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  facility_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7),
  open_time time not null,
  -- 24:00 means "until midnight".
  close_time time not null check (close_time > open_time),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (facility_id, org_id) references public.facilities (id, org_id) on delete cascade,
  unique (facility_id, weekday)
);

------------------------------------------------------------------------------------------------
-- Price rules
------------------------------------------------------------------------------------------------
create type public.price_audience as enum ('member', 'non_member');

create table public.price_rules (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  facility_id uuid not null,
  -- null = every court in the facility; set = this court only (wins over facility rules).
  resource_id uuid,
  weekdays smallint[] not null
    check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  audience public.price_audience not null,
  price_per_hour numeric(12, 2) not null check (price_per_hour >= 0),
  label text check (label is null or char_length(label) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (facility_id, org_id) references public.facilities (id, org_id) on delete cascade,
  foreign key (resource_id, org_id) references public.resources (id, org_id) on delete cascade
);
create index price_rules_facility_idx on public.price_rules (facility_id);

create trigger operating_hours_set_updated_at before update on public.operating_hours
  for each row execute function public.set_updated_at();
create trigger price_rules_set_updated_at before update on public.price_rules
  for each row execute function public.set_updated_at();
create trigger operating_hours_audit after insert or update or delete on public.operating_hours
  for each row execute function private.audit_row_change('id', '');
create trigger price_rules_audit after insert or update or delete on public.price_rules
  for each row execute function private.audit_row_change('id', '');

-- A court rule must be for a court of the same facility, and two rules at the same level
-- (same court, or both facility-wide) for the same audience can't cover the same minute:
-- the price would be ambiguous. Court rules may overlap facility rules (the court rule wins,
-- ADR-014). Locks the facility row so concurrent saves can't both pass the check.
create function private.check_price_rule()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.facilities where id = new.facility_id for update;
  if new.resource_id is not null and not exists (
    select 1 from public.resources r where r.id = new.resource_id and r.facility_id = new.facility_id
  ) then
    raise exception 'That court isn''t in this facility.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.price_rules p
    where p.facility_id = new.facility_id
      and p.id <> new.id
      and p.audience = new.audience
      and p.resource_id is not distinct from new.resource_id
      and p.weekdays && new.weekdays
      and p.start_time < new.end_time and new.start_time < p.end_time
  ) then
    raise exception 'This price overlaps another price for the same days and times.'
      using errcode = '23P01', hint = 'price_overlap';
  end if;
  return new;
end;
$$;
revoke all on function private.check_price_rule() from public, anon, authenticated;
create trigger price_rules_check before insert or update on public.price_rules
  for each row execute function private.check_price_rule();

------------------------------------------------------------------------------------------------
-- RLS: read with the facility (members too: prices and hours are public to the club);
-- owner/admin of an active club with the feature on write.
------------------------------------------------------------------------------------------------
alter table public.operating_hours enable row level security;
alter table public.price_rules enable row level security;

create policy operating_hours_select on public.operating_hours for select to authenticated
  using (public.facility_readable(facility_id));
create policy operating_hours_insert on public.operating_hours for insert to authenticated
  with check (public.facility_manageable_by_id(facility_id));
create policy operating_hours_update on public.operating_hours for update to authenticated
  using (public.facility_manageable_by_id(facility_id))
  with check (public.facility_manageable_by_id(facility_id));
create policy operating_hours_delete on public.operating_hours for delete to authenticated
  using (public.facility_manageable_by_id(facility_id));

create policy price_rules_select on public.price_rules for select to authenticated
  using (public.facility_readable(facility_id));
create policy price_rules_insert on public.price_rules for insert to authenticated
  with check (public.facility_manageable_by_id(facility_id));
create policy price_rules_update on public.price_rules for update to authenticated
  using (public.facility_manageable_by_id(facility_id))
  with check (public.facility_manageable_by_id(facility_id));
create policy price_rules_delete on public.price_rules for delete to authenticated
  using (public.facility_manageable_by_id(facility_id));

revoke all on public.operating_hours, public.price_rules from anon, authenticated;
grant select, delete on public.operating_hours, public.price_rules to authenticated;
grant insert (org_id, facility_id, weekday, open_time, close_time) on public.operating_hours to authenticated;
grant update (open_time, close_time) on public.operating_hours to authenticated;
grant insert (org_id, facility_id, resource_id, weekdays, start_time, end_time, audience,
              price_per_hour, label) on public.price_rules to authenticated;
grant update (resource_id, weekdays, start_time, end_time, audience, price_per_hour, label)
  on public.price_rules to authenticated;

------------------------------------------------------------------------------------------------
-- Pricing (the single source of price truth)
------------------------------------------------------------------------------------------------
-- Member price for anyone with an active role at the club (owners, staff and coaches booking
-- for themselves too); everyone else pays the non-member price. [Confirm ISS-017] — once
-- memberships exist (session 013), only members with an active plan get the member price.
create function private.price_audience_for(p_org_id uuid, p_user_id uuid)
returns public.price_audience
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_user_id is not null and exists (
      select 1 from public.org_members m
      where m.org_id = p_org_id and m.user_id = p_user_id and m.status = 'active'
    ) then 'member'::public.price_audience
    else 'non_member'::public.price_audience end;
$$;
revoke all on function private.price_audience_for(uuid, uuid) from public, anon, authenticated;

-- Price of using one court for a time range, for a user (null = guest / non-member).
-- Charged per minute at the rate that applies to that minute, so a booking across peak and
-- off-peak pays each part at its own rate [Confirm ISS-017]. Errors (errcode 22023):
--   hint 'invalid_range'  range not bounded, not on whole minutes, or longer than 24 hours
--   hint 'unavailable'    court/facility archived or not visible (feature off, other club)
--   hint 'outside_hours'  some minute is outside opening hours
--   hint 'no_price'       some minute has no price rule (such slots can't be booked)
-- Callers may quote for themselves or a guest; owner/admin/staff may quote for anyone.
create function public.quote_price(
  p_org_id uuid,
  p_resource_id uuid,
  p_during tstzrange,
  p_user_id uuid default null
)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_facility public.facilities;
  v_tz text;
  v_audience public.price_audience;
  v_total numeric;
  v_problem text;
begin
  if p_during is null or isempty(p_during) or lower_inf(p_during) or upper_inf(p_during)
     or upper(p_during) - lower(p_during) > interval '24 hours'
     or extract(second from lower(p_during)) <> 0 or extract(second from upper(p_during)) <> 0 then
    raise exception 'Choose a time range of up to 24 hours.' using errcode = '22023', hint = 'invalid_range';
  end if;

  if not (public.is_super_admin() or public.is_org_member(p_org_id)) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if p_user_id is not null and p_user_id is distinct from auth.uid()
     and not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[])
     and not public.is_super_admin() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;

  select f.* into v_facility
  from public.resources r join public.facilities f on f.id = r.facility_id
  where r.id = p_resource_id and r.org_id = p_org_id and r.active and f.active
    and public.facility_readable(f.id);
  if v_facility.id is null then
    raise exception 'This court isn''t available.' using errcode = '22023', hint = 'unavailable';
  end if;

  select o.timezone into v_tz from public.organizations o where o.id = p_org_id;
  v_audience := private.price_audience_for(p_org_id, p_user_id);

  with minutes as (
    select (m at time zone v_tz) as local_ts
    from generate_series(lower(p_during), upper(p_during) - interval '1 minute', interval '1 minute') m
  ), priced as (
    select
      exists (
        select 1 from public.operating_hours h
        where h.facility_id = v_facility.id
          and h.weekday = extract(isodow from mi.local_ts)
          and mi.local_ts::time >= h.open_time
          and (h.close_time = time '24:00' or mi.local_ts::time < h.close_time)
      ) as open,
      (
        select p.price_per_hour from public.price_rules p
        where p.facility_id = v_facility.id
          and p.audience = v_audience
          and (p.resource_id = p_resource_id or p.resource_id is null)
          and extract(isodow from mi.local_ts)::smallint = any (p.weekdays)
          and mi.local_ts::time >= p.start_time
          and (p.end_time = time '24:00' or mi.local_ts::time < p.end_time)
        -- Most specific wins: a court rule over a facility rule (ADR-014).
        order by (p.resource_id is null)
        limit 1
      ) as rate
    from minutes mi
  )
  select
    case when bool_and(open) is not true then 'outside_hours'
         when bool_and(rate is not null) is not true then 'no_price' end,
    round(sum(rate) / 60, 2)
  into v_problem, v_total
  from priced;

  if v_problem = 'outside_hours' then
    raise exception 'The club is closed for part of this time.' using errcode = '22023', hint = v_problem;
  elsif v_problem = 'no_price' then
    raise exception 'Part of this time has no price, so it can''t be booked.'
      using errcode = '22023', hint = v_problem;
  end if;
  return v_total;
end;
$$;

-- Lowest hourly price for a facility type at a club, for the "from ₱265/hr" label. Uses the
-- caller's own price (member or non-member). Null when nothing is priced.
create function public.get_facility_from_price(p_org_id uuid, p_facility_type text)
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
    and p.audience = private.price_audience_for(p_org_id, auth.uid())
    and (p.resource_id is null or exists (
      select 1 from public.resources r where r.id = p.resource_id and r.active));
$$;

revoke all on function public.quote_price(uuid, uuid, tstzrange, uuid) from public, anon;
revoke all on function public.get_facility_from_price(uuid, text) from public, anon;
grant execute on function public.quote_price(uuid, uuid, tstzrange, uuid) to authenticated;
grant execute on function public.get_facility_from_price(uuid, text) to authenticated;

------------------------------------------------------------------------------------------------
-- Save a facility's slot length and weekly hours in one transaction (runs as the caller, so
-- the RLS policies above apply). p_hours: [{"weekday": 1, "open_time": "06:00", "close_time": "22:00"}, …];
-- days left out are closed.
------------------------------------------------------------------------------------------------
create function public.set_facility_hours(p_facility_id uuid, p_slot_minutes integer, p_hours jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_org_id uuid;
begin
  if not public.facility_manageable_by_id(p_facility_id) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  select org_id into v_org_id from public.facilities where id = p_facility_id;
  update public.facilities set slot_minutes = p_slot_minutes
  where id = p_facility_id and slot_minutes is distinct from p_slot_minutes;
  delete from public.operating_hours where facility_id = p_facility_id;
  insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select v_org_id, p_facility_id, h.weekday, h.open_time, h.close_time
  from jsonb_to_recordset(coalesce(p_hours, '[]'::jsonb)) as h(weekday smallint, open_time time, close_time time);
end;
$$;
revoke all on function public.set_facility_hours(uuid, integer, jsonb) from public, anon;
grant execute on function public.set_facility_hours(uuid, integer, jsonb) to authenticated;
