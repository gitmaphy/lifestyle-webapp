-- Session 024: company dashboard and reports (ADR-027). Defaults proposed to Bryan 2026-12-11
-- [Confirm]: owner/admin see money, reports and export; front desk sees today's dashboard with
-- no money (only how many reservations are unpaid); coaches and members see nothing. Revenue =
-- payments recorded minus refunds, on the club day they were recorded. Utilisation = court
-- hours booked or held (blocks, sessions) / court hours open. All functions are per club.

create function private.require_report_access(p_org_id uuid, p_money boolean)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_org_id is null or not (
       public.has_support_access(p_org_id)
       or public.has_org_role(p_org_id, case when p_money then array['owner', 'admin']::public.org_role[]
                                             else array['owner', 'admin', 'staff']::public.org_role[] end)) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_report_access(uuid, boolean) from public, anon, authenticated;

-- Open court hours per court and club day (enabled sports, active facilities and courts).
create function private.open_hours(p_org_id uuid, p_from date, p_to date)
returns table (resource_id uuid, day date, open_start timestamptz, open_end timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, d::date,
         (d::date + h.open_time) at time zone o.timezone,
         (d::date + h.close_time) at time zone o.timezone
  from public.organizations o
  join public.facilities f on f.org_id = o.id and f.active
  join public.resources r on r.facility_id = f.id and r.active
  cross join generate_series(p_from, p_to, interval '1 day') d
  join public.operating_hours h on h.facility_id = f.id and h.weekday = extract(isodow from d)
  where o.id = p_org_id and public.org_feature_enabled(o.id, f.facility_type);
$$;
revoke all on function private.open_hours(uuid, date, date) from public, anon, authenticated;

-- Hours of a range that fall inside another.
create function private.overlap_hours(a tstzrange, b tstzrange)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case when a && b then extract(epoch from (upper(a * b) - lower(a * b))) / 3600 else 0 end::numeric;
$$;
revoke all on function private.overlap_hours(tstzrange, tstzrange) from public, anon, authenticated;

-- Per court: open, booked and held hours in the club days given; booked value of bookings.
create function public.report_courts(p_org_id uuid, p_from date, p_to date)
returns table (
  resource_id uuid,
  facility_type text,
  facility_name text,
  resource_name text,
  open_hours numeric,
  used_hours numeric,
  bookings integer,
  booked_value numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_report_access(p_org_id, false);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Choose a range of up to a year.' using errcode = '22023', hint = 'bad_range';
  end if;
  return query
  with slots as (select * from private.open_hours(p_org_id, p_from, p_to)),
  opened as (
    select s.resource_id, sum(extract(epoch from (s.open_end - s.open_start)) / 3600)::numeric as hours
    from slots s group by s.resource_id
  ),
  used as (
    select s.resource_id, sum(private.overlap_hours(u.during, tstzrange(s.open_start, s.open_end, '[)'))) as hours
    from slots s
    join (select b.resource_id, b.during from public.bookings b
          where b.org_id = p_org_id and b.status in ('pending', 'confirmed')
          union all
          select k.resource_id, k.during from public.resource_blocks k where k.org_id = p_org_id) u
      on u.resource_id = s.resource_id and u.during && tstzrange(s.open_start, s.open_end, '[)')
    group by s.resource_id
  ),
  booked as (
    select b.resource_id, count(*)::integer as n, sum(b.price) as value
    from public.bookings b
    join public.organizations o on o.id = b.org_id
    where b.org_id = p_org_id and b.status in ('pending', 'confirmed')
      and (lower(b.during) at time zone o.timezone)::date between p_from and p_to
    group by b.resource_id
  )
  select r.id, f.facility_type, f.name, r.name,
         round(coalesce(op.hours, 0), 2), round(least(coalesce(us.hours, 0), coalesce(op.hours, 0)), 2),
         coalesce(bk.n, 0),
         -- Booked value is money: owner/admin (and support) only.
         case when public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[])
                   or public.has_support_access(p_org_id)
              then coalesce(bk.value, 0) end
  from public.resources r
  join public.facilities f on f.id = r.facility_id
  left join opened op on op.resource_id = r.id
  left join used us on us.resource_id = r.id
  left join booked bk on bk.resource_id = r.id
  where r.org_id = p_org_id and r.active and f.active and public.org_feature_enabled(p_org_id, f.facility_type)
  order by f.name, r.name;
end;
$$;
revoke all on function public.report_courts(uuid, date, date) from public, anon;
grant execute on function public.report_courts(uuid, date, date) to authenticated;

-- Money taken per club day and category (sport of the reservation, or membership). Each
-- reservation payment counts under the sport of its highest-priced booking, so the totals add
-- up exactly to the payments and refunds tables.
create function public.report_revenue(p_org_id uuid, p_from date, p_to date)
returns table (day date, category text, paid numeric, refunded numeric, net numeric, payments integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text;
begin
  perform private.require_report_access(p_org_id, true);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Choose a range of up to a year.' using errcode = '22023', hint = 'bad_range';
  end if;
  select timezone into v_tz from public.organizations where id = p_org_id;
  return query
  with cat as (
    select p.id as payment_id,
           case when p.membership_id is not null then 'membership'
                else (select f.facility_type from public.bookings b
                      join public.booking_groups g on g.id = b.booking_group_id
                      join public.resources r on r.id = b.resource_id
                      join public.facilities f on f.id = r.facility_id
                      where g.payment_group_id = p.booking_group_id
                      order by b.price desc, b.id limit 1) end as category
    from public.payments p
    where p.org_id = p_org_id
      -- Only payments that can touch the range: recorded in it, or refunded in it.
      and (p.created_at between ((p_from - 1)::timestamp at time zone v_tz) and ((p_to + 2)::timestamp at time zone v_tz)
           or exists (select 1 from public.refunds rf where rf.payment_id = p.id
                      and rf.created_at between ((p_from - 1)::timestamp at time zone v_tz) and ((p_to + 2)::timestamp at time zone v_tz)))
  ),
  moves as (
    select (p.created_at at time zone v_tz)::date as d, c.category, p.amount as paid, 0::numeric as refunded, 1 as n
    from public.payments p join cat c on c.payment_id = p.id
    union all
    select (rf.created_at at time zone v_tz)::date, c.category, 0, rf.amount, 0
    from public.refunds rf join cat c on c.payment_id = rf.payment_id
    where rf.org_id = p_org_id
  )
  select m.d, coalesce(m.category, 'other'), sum(m.paid), sum(m.refunded), sum(m.paid) - sum(m.refunded), sum(m.n)::integer
  from moves m
  where m.d between p_from and p_to
  group by m.d, m.category
  order by m.d, 2;
end;
$$;
revoke all on function public.report_revenue(uuid, date, date) from public, anon;
grant execute on function public.report_revenue(uuid, date, date) to authenticated;

-- Today at a glance. Money columns are null for front desk.
create function public.report_today(p_org_id uuid)
returns table (
  bookings_today integer,
  open_hours numeric,
  used_hours numeric,
  check_ins_today integer,
  active_memberships integer,
  expiring_soon integer,
  unpaid_reservations integer,
  owed numeric,
  revenue_today numeric,
  revenue_30d numeric,
  revenue_prev_30d numeric,
  currency text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_today date;
  v_money boolean;
begin
  perform private.require_report_access(p_org_id, false);
  select * into v_org from public.organizations where id = p_org_id;
  v_today := (now() at time zone v_org.timezone)::date;
  v_money := public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[])
             or public.has_support_access(p_org_id);
  return query
  with courts as (select * from public.report_courts(p_org_id, v_today, v_today)),
  owing as (
    select g.payment_group_id as root, private.group_amount_due(g.payment_group_id) as due
    from public.booking_groups g
    where g.org_id = p_org_id and g.id = g.payment_group_id
      and exists (select 1 from public.bookings b
                  join public.booking_groups bg on bg.id = b.booking_group_id
                  where bg.payment_group_id = g.payment_group_id and b.status in ('pending', 'confirmed')
                    and (lower(b.during) at time zone v_org.timezone)::date <= v_today)
  ),
  owing_net as (
    select o.root, o.due - coalesce(n.paid, 0) + coalesce(n.refunded, 0) as left_to_pay
    from owing o cross join lateral private.net_paid(o.root, null) n
  ),
  money as (
    select coalesce(sum(r.net) filter (where r.day = v_today), 0) as today,
           coalesce(sum(r.net) filter (where r.day > v_today - 30), 0) as last30,
           coalesce(sum(r.net) filter (where r.day <= v_today - 30), 0) as prev30
    from public.report_revenue(p_org_id, v_today - 59, v_today) r
    where v_money
  )
  select (select count(*)::integer from public.bookings b
          where b.org_id = p_org_id and b.status in ('pending', 'confirmed')
            and (lower(b.during) at time zone v_org.timezone)::date = v_today),
         (select coalesce(sum(c.open_hours), 0) from courts c),
         (select coalesce(sum(c.used_hours), 0) from courts c),
         (select count(*)::integer from public.check_ins ci where ci.org_id = p_org_id and ci.check_in_date = v_today),
         (select count(*)::integer from public.memberships m
          where m.org_id = p_org_id and m.status = 'active' and m.starts_on <= v_today and m.ends_on >= v_today),
         (select count(*)::integer from public.memberships m
          where m.org_id = p_org_id and m.status = 'active' and m.ends_on between v_today and v_today + 7),
         (select count(*)::integer from owing_net w where w.left_to_pay > 0),
         case when v_money then (select coalesce(sum(w.left_to_pay), 0) from owing_net w where w.left_to_pay > 0) end,
         case when v_money then (select m.today from money m) end,
         case when v_money then (select m.last30 from money m) end,
         case when v_money then (select m.prev30 from money m) end,
         v_org.currency::text;
end;
$$;
revoke all on function public.report_today(uuid) from public, anon;
grant execute on function public.report_today(uuid) to authenticated;

-- Memberships per plan: running now, ending in the next 30 days, sold in the range.
create function public.report_memberships(p_org_id uuid, p_from date, p_to date)
returns table (plan_id uuid, plan_name text, active integer, ending_30d integer, sold integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  perform private.require_report_access(p_org_id, true);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Choose a range of up to a year.' using errcode = '22023', hint = 'bad_range';
  end if;
  select (now() at time zone o.timezone)::date into v_today from public.organizations o where o.id = p_org_id;
  return query
  select p.id, p.name,
         count(*) filter (where m.status = 'active' and m.starts_on <= v_today and m.ends_on >= v_today)::integer,
         count(*) filter (where m.status = 'active' and m.ends_on between v_today and v_today + 30)::integer,
         count(*) filter (where (m.created_at at time zone o.timezone)::date between p_from and p_to)::integer
  from public.membership_plans p
  join public.organizations o on o.id = p.org_id
  left join public.memberships m on m.plan_id = p.id
  where p.org_id = p_org_id
  group by p.id, p.name
  order by p.name;
end;
$$;
revoke all on function public.report_memberships(uuid, date, date) from public, anon;
grant execute on function public.report_memberships(uuid, date, date) to authenticated;
