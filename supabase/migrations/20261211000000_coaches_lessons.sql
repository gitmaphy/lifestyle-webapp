-- Session 021: coaches and lessons (ADR-024). Defaults approved by Bryan 2026-12-11: a lesson
-- also books a court (one step, all or nothing); coaches are org members with the coach role
-- (super admin adds the user, owner/admin set the profile, weekly availability and lesson
-- types); one price per lesson type including the court, paid at the club; coaches see only
-- their own lessons and students; lesson cancel follows the club cut-off (cancel_booking).

------------------------------------------------------------------------------------------------
-- Tables
------------------------------------------------------------------------------------------------
create table public.coaches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  user_id uuid not null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  bio text check (char_length(bio) <= 500),
  -- Sports this coach teaches (facility type keys).
  facility_types text[] not null check (cardinality(facility_types) between 1 and 10),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  unique (org_id, user_id),
  foreign key (org_id, user_id) references public.org_members (org_id, user_id) on delete cascade
);

create table public.coach_availability (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  coach_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time),
  foreign key (coach_id, org_id) references public.coaches (id, org_id) on delete cascade
);
create index coach_availability_coach_idx on public.coach_availability (coach_id, weekday);

create table public.lesson_types (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  facility_type text not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  minutes integer not null check (minutes between 30 and 240 and minutes % 30 = 0),
  -- Includes the court time.
  price numeric(12, 2) not null check (price >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (org_id, facility_type) references public.org_features (org_id, facility_type) on delete cascade
);

alter table public.bookings
  add column coach_id uuid,
  add column lesson_type_id uuid,
  add constraint bookings_coach_fk foreign key (coach_id, org_id) references public.coaches (id, org_id),
  add constraint bookings_lesson_type_fk foreign key (lesson_type_id, org_id) references public.lesson_types (id, org_id),
  add constraint bookings_lesson_both check ((coach_id is null) = (lesson_type_id is null)),
  -- A coach teaches one lesson at a time.
  add constraint bookings_coach_no_overlap exclude using gist (coach_id with =, during with &&)
    where (status in ('pending', 'confirmed') and coach_id is not null);

create trigger coaches_audit after insert or update or delete on public.coaches
  for each row execute function private.audit_row_change('id', '');
create trigger lesson_types_audit after insert or update or delete on public.lesson_types
  for each row execute function private.audit_row_change('id', '');

------------------------------------------------------------------------------------------------
-- RLS: read only; writes through the owner/admin RPCs below.
------------------------------------------------------------------------------------------------
alter table public.coaches enable row level security;
alter table public.coach_availability enable row level security;
alter table public.lesson_types enable row level security;
revoke all on public.coaches, public.coach_availability, public.lesson_types from anon, authenticated;
grant select on public.coaches, public.coach_availability, public.lesson_types to authenticated;

-- Members see active coaches; staff roles all; a coach their own; support visits all.
create policy coaches_select on public.coaches for select to authenticated
using (
  public.has_support_access(org_id)
  or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
  or (user_id = (select auth.uid()) and public.is_org_member(org_id))
  or (active and public.is_org_member(org_id))
);
create policy coach_availability_select on public.coach_availability for select to authenticated
using (exists (select 1 from public.coaches c where c.id = coach_id));
create policy lesson_types_select on public.lesson_types for select to authenticated
using (
  public.has_support_access(org_id)
  or (public.org_feature_enabled(org_id, facility_type)
      and (public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
           or (active and public.is_org_member(org_id))))
);
-- A coach reads their own lessons (names come only from coach_my_lessons).
create policy bookings_coach_select on public.bookings for select to authenticated
using (coach_id is not null and exists (
  select 1 from public.coaches c where c.id = coach_id and c.user_id = (select auth.uid())
    and public.is_org_member(c.org_id)));

------------------------------------------------------------------------------------------------
-- Owner/admin RPCs
------------------------------------------------------------------------------------------------
create function private.require_coach_editor(p_org_id uuid)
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
    raise exception 'Only the club''s owner or admins can change coaches and lessons.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_coach_editor(uuid) from public, anon, authenticated;

create function public.save_coach(
  p_org_id uuid,
  p_user_id uuid,
  p_display_name text,
  p_facility_types text[],
  p_bio text default null,
  p_active boolean default true
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_type text;
begin
  perform private.require_coach_editor(p_org_id);
  if not exists (select 1 from public.org_members m
                 where m.org_id = p_org_id and m.user_id = p_user_id and m.role = 'coach' and m.status = 'active') then
    raise exception 'This person isn''t a coach at the club. Ask the platform admin to add them as a coach.'
      using errcode = '22023', hint = 'not_coach';
  end if;
  if p_facility_types is null or cardinality(p_facility_types) = 0 then
    raise exception 'Choose at least one sport.' using errcode = '22023', hint = 'no_sport';
  end if;
  foreach v_type in array p_facility_types loop
    if not public.org_feature_enabled(p_org_id, v_type) then
      raise exception 'The club doesn''t offer %.', v_type using errcode = '22023', hint = 'feature_off';
    end if;
  end loop;
  insert into public.coaches (org_id, user_id, display_name, bio, facility_types, active)
  values (p_org_id, p_user_id, btrim(p_display_name), nullif(btrim(p_bio), ''),
          (select array_agg(distinct t order by t) from unnest(p_facility_types) t), coalesce(p_active, true))
  on conflict (org_id, user_id) do update
    set display_name = excluded.display_name, bio = excluded.bio, facility_types = excluded.facility_types,
        active = excluded.active, updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.save_coach(uuid, uuid, text, text[], text, boolean) from public, anon;
grant execute on function public.save_coach(uuid, uuid, text, text[], text, boolean) to authenticated;

-- Replaces the coach's weekly windows: [{weekday, start, end}] in club time.
create function public.set_coach_availability(p_coach_id uuid, p_windows jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select c.org_id into v_org from public.coaches c where c.id = p_coach_id for update;
  perform private.require_coach_editor(v_org);
  if jsonb_typeof(p_windows) is distinct from 'array' or jsonb_array_length(p_windows) > 50 then
    raise exception 'Give up to 50 time windows.' using errcode = '22023', hint = 'bad_windows';
  end if;
  delete from public.coach_availability where coach_id = p_coach_id;
  begin
    insert into public.coach_availability (org_id, coach_id, weekday, start_time, end_time)
    select v_org, p_coach_id, (w ->> 'weekday')::smallint, (w ->> 'start')::time, (w ->> 'end')::time
    from jsonb_array_elements(p_windows) w;
  exception when check_violation or not_null_violation or invalid_datetime_format or invalid_text_representation then
    raise exception 'Each window needs a day and an end time after its start time.'
      using errcode = '22023', hint = 'bad_windows';
  end;
end;
$$;
revoke all on function public.set_coach_availability(uuid, jsonb) from public, anon;
grant execute on function public.set_coach_availability(uuid, jsonb) to authenticated;

create function public.save_lesson_type(
  p_org_id uuid,
  p_facility_type text,
  p_name text,
  p_minutes integer,
  p_price numeric,
  p_active boolean default true,
  p_lesson_type_id uuid default null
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
  perform private.require_coach_editor(p_org_id);
  if not public.org_feature_enabled(p_org_id, p_facility_type) then
    raise exception 'The club doesn''t offer this sport.' using errcode = '22023', hint = 'feature_off';
  end if;
  if p_price is null or p_price < 0 or p_price <> round(p_price, 2) then
    raise exception 'Enter a price of 0 or more.' using errcode = '22023', hint = 'bad_price';
  end if;
  if p_lesson_type_id is null then
    insert into public.lesson_types (org_id, facility_type, name, minutes, price, currency, active)
    select p_org_id, p_facility_type, btrim(p_name), p_minutes, p_price, o.currency, coalesce(p_active, true)
    from public.organizations o where o.id = p_org_id
    returning id into v_id;
  else
    update public.lesson_types
    set facility_type = p_facility_type, name = btrim(p_name), minutes = p_minutes, price = p_price,
        active = coalesce(p_active, true), updated_at = now()
    where id = p_lesson_type_id and org_id = p_org_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Lesson type not found.' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
exception when check_violation then
  raise exception 'Lessons are 30 to 240 minutes, in steps of 30, and need a name.'
    using errcode = '22023', hint = 'bad_lesson_type';
end;
$$;
revoke all on function public.save_lesson_type(uuid, text, text, integer, numeric, boolean, uuid) from public, anon;
grant execute on function public.save_lesson_type(uuid, text, text, integer, numeric, boolean, uuid) to authenticated;

-- A coach profile counts only while the person is still an active coach at the club.
create function private.coach_is_current(p_org_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.org_members m
                 where m.org_id = p_org_id and m.user_id = p_user_id and m.role = 'coach' and m.status = 'active');
$$;
revoke all on function private.coach_is_current(uuid, uuid) from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- Is this lesson inside one of the coach's weekly windows (club time)?
------------------------------------------------------------------------------------------------
create function private.coach_available(p_coach_id uuid, p_tz text, p_during tstzrange)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (lower(p_during) at time zone p_tz)::date = ((upper(p_during) - interval '1 microsecond') at time zone p_tz)::date
    and exists (
      select 1 from public.coach_availability a
      where a.coach_id = p_coach_id
        and a.weekday = extract(isodow from lower(p_during) at time zone p_tz)
        and a.start_time <= (lower(p_during) at time zone p_tz)::time
        and (case when (upper(p_during) at time zone p_tz)::time = '00:00' then time '24:00'
                  else (upper(p_during) at time zone p_tz)::time end) <= a.end_time);
$$;
revoke all on function private.coach_available(uuid, text, tstzrange) from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- get_lesson_times: free start times for a coach + lesson type on a club day, each with the
-- first court that is free for the whole lesson. No names.
------------------------------------------------------------------------------------------------
create function public.get_lesson_times(p_org_id uuid, p_coach_id uuid, p_lesson_type_id uuid, p_date date)
returns table (starts_at timestamptz, ends_at timestamptz, resource_id uuid, resource_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_coach public.coaches;
  v_type public.lesson_types;
  v_advance integer;
begin
  select * into v_org from public.organizations where id = p_org_id;
  select * into v_coach from public.coaches
  where id = p_coach_id and org_id = p_org_id and active and private.coach_is_current(org_id, user_id);
  select * into v_type from public.lesson_types where id = p_lesson_type_id and org_id = p_org_id and active;
  if v_org.id is null or not public.is_org_member(p_org_id) or v_coach.id is null or v_type.id is null
     or not v_type.facility_type = any (v_coach.facility_types)
     or not public.org_feature_enabled(p_org_id, v_type.facility_type) then
    return;
  end if;
  select coalesce(s.advance_days, 14) into v_advance from public.org_settings s where s.org_id = p_org_id;
  if p_date < (now() at time zone v_org.timezone)::date
     or p_date > (now() at time zone v_org.timezone)::date + coalesce(v_advance, 14) then
    return;
  end if;
  return query
  with starts as (
    select ((p_date + a.start_time) + make_interval(mins => 30 * g)) as local_start
    from public.coach_availability a
    cross join lateral generate_series(0, 47) g
    where a.coach_id = p_coach_id and a.weekday = extract(isodow from p_date)
      and (a.start_time + make_interval(mins => 30 * g + v_type.minutes)) <= a.end_time
      and 30 * g + v_type.minutes <= extract(epoch from (a.end_time - a.start_time)) / 60
  ),
  slots as (
    select distinct (s.local_start at time zone v_org.timezone) as s_at,
           ((s.local_start + make_interval(mins => v_type.minutes)) at time zone v_org.timezone) as e_at
    from starts s
  )
  select sl.s_at, sl.e_at, c.id, c.name
  from slots sl
  cross join lateral (
    select r.id, r.name
    from public.resources r
    join public.facilities f on f.id = r.facility_id
    join public.operating_hours h on h.facility_id = f.id
      and h.weekday = extract(isodow from sl.s_at at time zone v_org.timezone)
    where r.org_id = p_org_id and r.active and f.active and f.facility_type = v_type.facility_type
      and v_type.minutes % f.slot_minutes = 0
      and extract(epoch from ((sl.s_at at time zone v_org.timezone)::time - h.open_time))::integer % (f.slot_minutes * 60) = 0
      and h.open_time <= (sl.s_at at time zone v_org.timezone)::time
      and (sl.e_at at time zone v_org.timezone)::time <= h.close_time
      and not exists (select 1 from public.bookings b where b.resource_id = r.id
                      and b.status in ('pending', 'confirmed') and b.during && tstzrange(sl.s_at, sl.e_at, '[)'))
      and not exists (select 1 from public.resource_blocks k where k.resource_id = r.id
                      and k.during && tstzrange(sl.s_at, sl.e_at, '[)'))
    order by f.name, r.name
    limit 1
  ) c
  where sl.s_at > now()
    and not exists (select 1 from public.bookings b where b.coach_id = p_coach_id
                    and b.status in ('pending', 'confirmed') and b.during && tstzrange(sl.s_at, sl.e_at, '[)'))
  order by sl.s_at;
end;
$$;
revoke all on function public.get_lesson_times(uuid, uuid, uuid, date) from public, anon;
grant execute on function public.get_lesson_times(uuid, uuid, uuid, date) to authenticated;

------------------------------------------------------------------------------------------------
-- book_lesson: the court through create_booking_group (every booking rule: member, window,
-- hours, slots, blocks, court overlap, daily limit), then the lesson on top in the same
-- transaction. The lesson type's price replaces the court price; free court hours and
-- punch-card visits are not used for lessons (given straight back). Any failure: nothing booked.
------------------------------------------------------------------------------------------------
create function public.book_lesson(
  p_org_id uuid,
  p_coach_id uuid,
  p_lesson_type_id uuid,
  p_resource_id uuid,
  p_start timestamptz,
  p_user_id uuid default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_coach public.coaches;
  v_type public.lesson_types;
  v_court_type text;
  v_end timestamptz;
  v_group uuid;
  v_usage record;
begin
  select * into v_org from public.organizations where id = p_org_id;
  if v_org.id is null or not public.is_org_member(p_org_id) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  -- One lesson booking per coach at a time.
  select * into v_coach from public.coaches where id = p_coach_id and org_id = p_org_id for update;
  select * into v_type from public.lesson_types where id = p_lesson_type_id and org_id = p_org_id;
  if v_coach.id is null or not v_coach.active or not private.coach_is_current(v_coach.org_id, v_coach.user_id) then
    raise exception 'This coach isn''t taking lessons.' using errcode = '22023', hint = 'coach_unavailable';
  end if;
  if v_type.id is null or not v_type.active or not v_type.facility_type = any (v_coach.facility_types) then
    raise exception 'This coach doesn''t teach this lesson.' using errcode = '22023', hint = 'lesson_unavailable';
  end if;
  select f.facility_type into v_court_type
  from public.resources r join public.facilities f on f.id = r.facility_id
  where r.id = p_resource_id and r.org_id = p_org_id;
  if v_court_type is distinct from v_type.facility_type then
    raise exception 'Choose a court for this sport.' using errcode = '22023', hint = 'unavailable';
  end if;
  v_end := p_start + make_interval(mins => v_type.minutes);
  if not private.coach_available(p_coach_id, v_org.timezone, tstzrange(p_start, v_end, '[)')) then
    raise exception 'The coach isn''t available at this time.' using errcode = '22023', hint = 'coach_unavailable';
  end if;

  v_group := public.create_booking_group(
    p_org_id,
    jsonb_build_array(jsonb_build_object('resource_id', p_resource_id, 'start', p_start, 'end', v_end)),
    p_user_id
  );

  -- Lessons don't use free court hours or punch-card visits.
  for v_usage in
    update public.entitlement_usage set released_at = now()
    where booking_group_id = v_group and released_at is null
    returning kind, membership_id
  loop
    if v_usage.kind = 'visit' then
      update public.memberships set visits_left = visits_left + 1 where id = v_usage.membership_id;
    end if;
  end loop;

  begin
    update public.bookings
    set coach_id = p_coach_id, lesson_type_id = p_lesson_type_id, price = v_type.price
    where booking_group_id = v_group;
  exception when exclusion_violation then
    raise exception 'The coach was just booked by someone else.' using errcode = '23P01', hint = 'coach_taken';
  end;
  update public.booking_groups set total = v_type.price where id = v_group;
  return v_group;
end;
$$;
revoke all on function public.book_lesson(uuid, uuid, uuid, uuid, timestamptz, uuid) from public, anon;
grant execute on function public.book_lesson(uuid, uuid, uuid, uuid, timestamptz, uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- coach_my_lessons: the signed-in coach's own lessons with their students' names.
------------------------------------------------------------------------------------------------
create function public.coach_my_lessons(p_org_id uuid, p_from date, p_days integer default 14)
returns table (
  booking_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  resource_name text,
  lesson_name text,
  student_name text,
  status public.booking_status
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, lower(b.during), upper(b.during), r.name, lt.name,
         coalesce(nullif(btrim(p.full_name), ''), g.guest_name, 'Member'), b.status
  from public.coaches c
  join public.organizations o on o.id = c.org_id
  join public.bookings b on b.coach_id = c.id
  join public.booking_groups g on g.id = b.booking_group_id
  join public.resources r on r.id = b.resource_id
  join public.lesson_types lt on lt.id = b.lesson_type_id
  left join public.profiles p on p.id = b.user_id
  where c.org_id = p_org_id and c.user_id = (select auth.uid()) and public.is_org_member(p_org_id)
    and (lower(b.during) at time zone o.timezone)::date between p_from and p_from + least(greatest(p_days, 1), 60)
  order by lower(b.during);
$$;
revoke all on function public.coach_my_lessons(uuid, date, integer) from public, anon;
grant execute on function public.coach_my_lessons(uuid, date, integer) to authenticated;

------------------------------------------------------------------------------------------------
-- A staff move rebooks through create_booking_group, which knows nothing of coaches, so moving a
-- lesson would drop its coach. Refuse it for now; staff cancel and the member rebooks.
------------------------------------------------------------------------------------------------
create function private.no_lesson_move()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.coach_id is not null and new.status = 'cancelled'
     and current_setting('app.booking_move', true) = 'on' then
    raise exception 'Lessons can''t be moved yet. Cancel it, and the member can book a new time with the coach.'
      using errcode = '22023', hint = 'lesson_move';
  end if;
  return new;
end;
$$;
revoke all on function private.no_lesson_move() from public, anon, authenticated;
create trigger bookings_no_lesson_move before update of status on public.bookings
  for each row execute function private.no_lesson_move();
