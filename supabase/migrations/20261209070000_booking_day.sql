-- Session 012: the member booking grid for one club day in one call (batch quote, ADR-016).
-- Returns every slot of every active court of a facility type, with the caller's price and a
-- state. Never says who booked: only 'booked'. Slots come from opening hours and slot length, in
-- the club's time zone; prices come from quote_price (the only price source, ADR-014).

create function public.get_booking_day(p_org_id uuid, p_facility_type text, p_date date)
returns table (
  resource_id uuid,
  resource_name text,
  facility_id uuid,
  facility_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  price numeric,
  state text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_facility record;
  v_court record;
  v_open time;
  v_close time;
  v_start timestamptz;
  v_end timestamptz;
  v_day_end timestamptz;
  v_price numeric;
begin
  if not public.is_org_member(p_org_id) or not public.org_feature_enabled(p_org_id, p_facility_type) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  select o.timezone into v_tz from public.organizations o where o.id = p_org_id;

  for v_facility in
    select f.id, f.name, f.slot_minutes from public.facilities f
    where f.org_id = p_org_id and f.facility_type = p_facility_type and f.active
    order by f.name, f.id
  loop
    select h.open_time, h.close_time into v_open, v_close
    from public.operating_hours h
    where h.facility_id = v_facility.id and h.weekday = extract(isodow from p_date);
    continue when v_open is null;

    for v_court in
      select r.id, r.name from public.resources r
      where r.facility_id = v_facility.id and r.active
      order by r.name, r.id
    loop
      v_start := (p_date + v_open) at time zone v_tz;
      v_day_end := (p_date + v_close) at time zone v_tz;
      loop
        v_end := v_start + make_interval(mins => v_facility.slot_minutes);
        exit when v_end > v_day_end;
        begin
          v_price := public.quote_price(p_org_id, v_court.id, tstzrange(v_start, v_end, '[)'), auth.uid());
        exception when sqlstate '22023' then
          v_price := null;
        end;
        resource_id := v_court.id;
        resource_name := v_court.name;
        facility_id := v_facility.id;
        facility_name := v_facility.name;
        starts_at := v_start;
        ends_at := v_end;
        price := v_price;
        state := case
          when v_start <= now() then 'past'
          when exists (select 1 from public.resource_blocks b
                       where b.resource_id = v_court.id and b.during && tstzrange(v_start, v_end, '[)')) then 'blocked'
          when exists (select 1 from public.bookings k
                       where k.resource_id = v_court.id and k.status in ('pending', 'confirmed')
                         and k.during && tstzrange(v_start, v_end, '[)')) then 'booked'
          when v_price is null then 'unavailable'
          else 'available'
        end;
        return next;
        v_start := v_end;
      end loop;
    end loop;
  end loop;
end;
$$;
revoke all on function public.get_booking_day(uuid, text, date) from public, anon;
grant execute on function public.get_booking_day(uuid, text, date) to authenticated;
