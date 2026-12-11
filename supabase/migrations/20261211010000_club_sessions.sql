-- Session 022: classes, clinics and open plays with capacity and waitlists (ADR-025).
-- Defaults proposed to Bryan 2026-12-11 [Confirm]: owner/admin schedule (optionally weekly);
-- one price per person, paid at the club; any active member can join; full → waitlist, first
-- in line moves in automatically and is notified; leaving follows the club cut-off; a session on
-- a court holds the court (a resource block tied to the session).

alter type public.notification_kind add value 'waitlist_promoted';
alter type public.notification_kind add value 'session_cancelled';

create type public.club_session_kind as enum ('class', 'clinic', 'open_play');
create type public.attendee_status as enum ('joined', 'waitlisted', 'cancelled');

create table public.club_sessions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  facility_id uuid not null,
  resource_id uuid,
  kind public.club_session_kind not null,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  description text check (char_length(description) <= 500),
  during tstzrange not null check (not isempty(during) and lower(during) is not null and upper(during) is not null),
  capacity integer not null check (capacity between 1 and 200),
  price numeric(12, 2) not null check (price >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  series_id uuid,
  cancelled_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (facility_id, org_id) references public.facilities (id, org_id) on delete cascade,
  foreign key (resource_id, org_id) references public.resources (id, org_id) on delete cascade
);
create index club_sessions_org_during_idx on public.club_sessions using gist (org_id, during);

-- The court hold: a block that belongs to the session (deleted with it).
alter table public.resource_blocks
  add column club_session_id uuid references public.club_sessions (id) on delete cascade;
create unique index resource_blocks_session_key on public.resource_blocks (club_session_id)
  where club_session_id is not null;

create table public.session_attendees (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  session_id uuid not null,
  user_id uuid not null,
  status public.attendee_status not null,
  -- Waitlist order: first come, first served.
  joined_at timestamptz not null default clock_timestamp(),
  promoted_at timestamptz,
  cancelled_at timestamptz,
  foreign key (session_id, org_id) references public.club_sessions (id, org_id) on delete cascade,
  foreign key (org_id, user_id) references public.org_members (org_id, user_id) on delete cascade
);
create unique index session_attendees_once on public.session_attendees (session_id, user_id)
  where status <> 'cancelled';
create index session_attendees_queue_idx on public.session_attendees (session_id, status, joined_at, id);

alter table public.notifications
  add column club_session_id uuid references public.club_sessions (id) on delete cascade,
  drop constraint notifications_has_subject,
  add constraint notifications_has_subject
    check (booking_group_id is not null or booking_id is not null or membership_id is not null
           or club_session_id is not null);

create trigger club_sessions_audit after insert or update or delete on public.club_sessions
  for each row execute function private.audit_row_change('id', '');
create trigger session_attendees_audit after insert or update or delete on public.session_attendees
  for each row execute function private.audit_row_change('id', '');

-- A session's court hold goes only with the session (not from the Blocks list).
create function private.keep_session_block()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.club_session_id is not null and current_setting('app.session_cancel', true) is distinct from 'on'
     and exists (select 1 from public.club_sessions s where s.id = old.club_session_id) then
    raise exception 'This time is held for a session. Cancel the session instead.'
      using errcode = '22023', hint = 'session_block';
  end if;
  return old;
end;
$$;
revoke all on function private.keep_session_block() from public, anon, authenticated;
create trigger resource_blocks_keep_session before delete on public.resource_blocks
  for each row execute function private.keep_session_block();

------------------------------------------------------------------------------------------------
-- RLS: read only; writes through the RPCs below.
------------------------------------------------------------------------------------------------
alter table public.club_sessions enable row level security;
alter table public.session_attendees enable row level security;
revoke all on public.club_sessions, public.session_attendees from anon, authenticated;
grant select on public.club_sessions, public.session_attendees to authenticated;

create policy club_sessions_select on public.club_sessions for select to authenticated
using (
  public.has_support_access(org_id)
  or (public.is_org_member(org_id) and public.facility_readable(facility_id))
);
-- Members see only their own row; names of others only through staff RPCs.
create policy session_attendees_select on public.session_attendees for select to authenticated
using (
  public.has_support_access(org_id)
  or (exists (select 1 from public.club_sessions s where s.id = session_id)
      and (public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
           or (user_id = (select auth.uid()) and public.is_org_member(org_id))))
);

------------------------------------------------------------------------------------------------
-- Owner/admin: schedule (optionally weekly) and cancel.
------------------------------------------------------------------------------------------------
create function public.staff_create_session(
  p_org_id uuid,
  p_facility_id uuid,
  p_kind public.club_session_kind,
  p_title text,
  p_start timestamptz,
  p_end timestamptz,
  p_capacity integer,
  p_price numeric,
  p_resource_id uuid default null,
  p_description text default null,
  p_weeks integer default 1
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_facility public.facilities;
  v_series uuid := gen_random_uuid();
  v_session uuid;
  v_during tstzrange;
  v_week integer;
begin
  select * into v_org from public.organizations where id = p_org_id;
  if v_org.id is null or not public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[])
     or not public.org_is_active(p_org_id) then
    raise exception 'Only the club''s owner or admins can schedule sessions.' using errcode = '42501';
  end if;
  select * into v_facility from public.facilities
  where id = p_facility_id and org_id = p_org_id and active;
  if v_facility.id is null or not public.org_feature_enabled(p_org_id, v_facility.facility_type) then
    raise exception 'Choose an open facility.' using errcode = '22023', hint = 'unavailable';
  end if;
  if p_resource_id is not null and not exists (
       select 1 from public.resources r where r.id = p_resource_id and r.facility_id = p_facility_id and r.active) then
    raise exception 'Choose a court in this facility.' using errcode = '22023', hint = 'unavailable';
  end if;
  if p_start is null or p_end is null or p_end <= p_start or p_end - p_start > interval '12 hours' then
    raise exception 'The session needs an end time after its start, up to 12 hours.'
      using errcode = '22023', hint = 'bad_time';
  end if;
  if p_start <= now() then
    raise exception 'Choose a time in the future.' using errcode = '22023', hint = 'in_past';
  end if;
  if p_weeks is null or p_weeks not between 1 and 26 then
    raise exception 'Repeat for 1 to 26 weeks.' using errcode = '22023', hint = 'bad_weeks';
  end if;
  if p_price is null or p_price < 0 or p_price <> round(p_price, 2) then
    raise exception 'Enter a price of 0 or more.' using errcode = '22023', hint = 'bad_price';
  end if;

  for v_week in 0 .. p_weeks - 1 loop
    -- Same club clock time each week (the club zone keeps it right across offsets).
    v_during := tstzrange(
      ((p_start at time zone v_org.timezone) + make_interval(weeks => v_week)) at time zone v_org.timezone,
      ((p_end at time zone v_org.timezone) + make_interval(weeks => v_week)) at time zone v_org.timezone,
      '[)');
    begin
      insert into public.club_sessions (org_id, facility_id, resource_id, kind, title, description, during,
                                        capacity, price, currency, series_id)
      values (p_org_id, p_facility_id, p_resource_id, p_kind, btrim(p_title), nullif(btrim(p_description), ''),
              v_during, p_capacity, p_price, v_org.currency, case when p_weeks > 1 then v_series end)
      returning id into v_session;
    exception when check_violation then
      raise exception 'Give the session a title (up to 80 characters) and 1 to 200 places.'
        using errcode = '22023', hint = 'bad_session';
    end;
    if p_resource_id is not null then
      begin
        insert into public.resource_blocks (org_id, resource_id, during, reason, club_session_id)
        values (p_org_id, p_resource_id, v_during, left(btrim(p_title), 120), v_session);
      exception when exclusion_violation then
        raise exception 'The court is already booked or blocked in week %.', v_week + 1
          using errcode = '23P01', hint = 'court_taken';
      end;
    end if;
  end loop;
  return case when p_weeks > 1 then v_series else v_session end;
end;
$$;
revoke all on function public.staff_create_session(uuid, uuid, public.club_session_kind, text, timestamptz, timestamptz, integer, numeric, uuid, text, integer) from public, anon;
grant execute on function public.staff_create_session(uuid, uuid, public.club_session_kind, text, timestamptz, timestamptz, integer, numeric, uuid, text, integer) to authenticated;

create function public.staff_cancel_session(p_session_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_s public.club_sessions;
begin
  select * into v_s from public.club_sessions where id = p_session_id for update;
  if v_s.id is null or not public.has_org_role(v_s.org_id, array['owner', 'admin']::public.org_role[])
     or not public.org_is_active(v_s.org_id) then
    raise exception 'Session not found.' using errcode = 'P0002';
  end if;
  if v_s.cancelled_at is not null then
    raise exception 'This session is already cancelled.' using errcode = '22023', hint = 'not_active';
  end if;
  update public.club_sessions set cancelled_at = now() where id = p_session_id;
  insert into public.notifications (org_id, user_id, kind, club_session_id)
  select a.org_id, a.user_id, 'session_cancelled', a.session_id
  from public.session_attendees a where a.session_id = p_session_id and a.status <> 'cancelled';
  update public.session_attendees set status = 'cancelled', cancelled_at = now()
  where session_id = p_session_id and status <> 'cancelled';
  perform set_config('app.session_cancel', 'on', true);
  delete from public.resource_blocks where club_session_id = p_session_id;
  perform set_config('app.session_cancel', '', true);
end;
$$;
revoke all on function public.staff_cancel_session(uuid) from public, anon;
grant execute on function public.staff_cancel_session(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Schedule with counts and the caller's place; no names.
------------------------------------------------------------------------------------------------
create function public.get_sessions(p_org_id uuid, p_from date, p_days integer default 14)
returns table (
  id uuid,
  kind public.club_session_kind,
  title text,
  description text,
  facility_type text,
  facility_name text,
  resource_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  capacity integer,
  price numeric,
  currency text,
  joined integer,
  waitlisted integer,
  cancelled boolean,
  my_status public.attendee_status,
  my_place integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.kind, s.title, s.description, f.facility_type, f.name, r.name,
         lower(s.during), upper(s.during), s.capacity, s.price, s.currency,
         (select count(*)::integer from public.session_attendees a where a.session_id = s.id and a.status = 'joined'),
         (select count(*)::integer from public.session_attendees a where a.session_id = s.id and a.status = 'waitlisted'),
         s.cancelled_at is not null,
         me.status,
         case when me.status = 'waitlisted' then
           (select count(*)::integer from public.session_attendees w
            where w.session_id = s.id and w.status = 'waitlisted'
              and (w.joined_at, w.id) <= (me.joined_at, me.id)) end
  from public.club_sessions s
  join public.organizations o on o.id = s.org_id
  join public.facilities f on f.id = s.facility_id
  left join public.resources r on r.id = s.resource_id
  left join lateral (
    select a.status, a.joined_at, a.id from public.session_attendees a
    where a.session_id = s.id and a.user_id = (select auth.uid()) and a.status <> 'cancelled'
  ) me on true
  where s.org_id = p_org_id
    and (public.is_org_member(p_org_id) or public.has_support_access(p_org_id))
    and public.org_feature_enabled(p_org_id, f.facility_type)
    and upper(s.during) > now()
    and (lower(s.during) at time zone o.timezone)::date between p_from and p_from + least(greatest(p_days, 1), 60)
  order by lower(s.during), s.title;
$$;
revoke all on function public.get_sessions(uuid, date, integer) from public, anon;
grant execute on function public.get_sessions(uuid, date, integer) to authenticated;

------------------------------------------------------------------------------------------------
-- Join and leave. The session row is locked, so places are counted one caller at a time.
------------------------------------------------------------------------------------------------
create function private.lock_open_session(p_session_id uuid)
returns public.club_sessions
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_s public.club_sessions;
  v_type text;
begin
  select * into v_s from public.club_sessions where id = p_session_id for update;
  select f.facility_type into v_type from public.facilities f where f.id = v_s.facility_id;
  if v_s.id is null or not public.is_org_member(v_s.org_id) or not public.org_feature_enabled(v_s.org_id, v_type) then
    raise exception 'Session not found.' using errcode = 'P0002';
  end if;
  if not public.org_is_active(v_s.org_id) then
    raise exception 'This club is temporarily unavailable.' using errcode = '42501', hint = 'org_inactive';
  end if;
  if v_s.cancelled_at is not null then
    raise exception 'This session was cancelled.' using errcode = '22023', hint = 'session_cancelled';
  end if;
  if lower(v_s.during) <= now() then
    raise exception 'This session has already started.' using errcode = '22023', hint = 'in_past';
  end if;
  return v_s;
end;
$$;
revoke all on function private.lock_open_session(uuid) from public, anon, authenticated;

create function public.join_session(p_session_id uuid)
returns public.attendee_status
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_s public.club_sessions := private.lock_open_session(p_session_id);
  v_joined integer;
  v_status public.attendee_status;
begin
  select count(*) into v_joined from public.session_attendees
  where session_id = p_session_id and status = 'joined';
  v_status := case when v_joined < v_s.capacity then 'joined' else 'waitlisted' end;
  begin
    insert into public.session_attendees (org_id, session_id, user_id, status)
    values (v_s.org_id, p_session_id, auth.uid(), v_status);
  exception when unique_violation then
    raise exception 'You''re already on this session.' using errcode = '22023', hint = 'already_joined';
  end;
  return v_status;
end;
$$;
revoke all on function public.join_session(uuid) from public, anon;
grant execute on function public.join_session(uuid) to authenticated;

create function public.leave_session(p_session_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_s public.club_sessions := private.lock_open_session(p_session_id);
  v_me public.session_attendees;
  v_cutoff integer;
  v_next public.session_attendees;
begin
  select * into v_me from public.session_attendees
  where session_id = p_session_id and user_id = auth.uid() and status <> 'cancelled';
  if v_me.id is null then
    raise exception 'You''re not on this session.' using errcode = '22023', hint = 'not_joined';
  end if;
  -- The waitlist can be left any time; a place only before the club's cut-off.
  select s.cancel_cutoff_hours into v_cutoff from public.org_settings s where s.org_id = v_s.org_id;
  if v_me.status = 'joined' and lower(v_s.during) - now() < make_interval(hours => coalesce(v_cutoff, 0)) then
    raise exception 'You can leave up to % hours before the start. Contact the club.', coalesce(v_cutoff, 0)
      using errcode = '22023', hint = 'past_cutoff';
  end if;
  update public.session_attendees set status = 'cancelled', cancelled_at = now() where id = v_me.id;
  if v_me.status = 'joined' then
    select * into v_next from public.session_attendees
    where session_id = p_session_id and status = 'waitlisted'
    order by joined_at, id limit 1;
    if v_next.id is not null then
      update public.session_attendees set status = 'joined', promoted_at = now() where id = v_next.id;
      insert into public.notifications (org_id, user_id, kind, club_session_id)
      values (v_s.org_id, v_next.user_id, 'waitlist_promoted', p_session_id);
    end if;
  end if;
end;
$$;
revoke all on function public.leave_session(uuid) from public, anon;
grant execute on function public.leave_session(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Staff: who is coming and who is waiting.
------------------------------------------------------------------------------------------------
create function public.staff_session_attendees(p_session_id uuid)
returns table (user_id uuid, full_name text, status public.attendee_status, place integer, joined_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.user_id, coalesce(nullif(btrim(p.full_name), ''), 'Member'), a.status,
         row_number() over (partition by a.status order by a.joined_at, a.id)::integer, a.joined_at
  from public.club_sessions s
  join public.session_attendees a on a.session_id = s.id and a.status <> 'cancelled'
  left join public.profiles p on p.id = a.user_id
  where s.id = p_session_id
    and (public.has_org_role(s.org_id, array['owner', 'admin', 'staff']::public.org_role[])
         or public.has_support_access(s.org_id))
  order by a.status, a.joined_at, a.id;
$$;
revoke all on function public.staff_session_attendees(uuid) from public, anon;
grant execute on function public.staff_session_attendees(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Notifications for sessions: title and time instead of a court.
------------------------------------------------------------------------------------------------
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
         coalesce(r.name, cs.title), coalesce(lower(b.during), lower(cs.during)),
         coalesce(upper(b.during), upper(cs.during)), coalesce(s.slot_count, 0),
         coalesce(n.kind::text = 'booking_cancelled' and b.cancelled_by is distinct from b.user_id, false),
         p.name, m.ends_on
  from public.notifications n
  left join lateral (
    select count(*)::integer as slot_count,
           (array_agg(x.id order by lower(x.during), x.resource_id))[1] as first_id
    from public.bookings x
    where (n.booking_id is not null and x.id = n.booking_id)
       or (n.booking_id is null and n.booking_group_id is not null and x.booking_group_id = n.booking_group_id)
  ) s on n.membership_id is null and n.club_session_id is null
  left join public.bookings b on b.id = s.first_id
  left join public.resources r on r.id = b.resource_id
  left join public.memberships m on m.id = n.membership_id
  left join public.membership_plans p on p.id = m.plan_id
  left join public.club_sessions cs on cs.id = n.club_session_id
  where n.user_id = (select auth.uid())
    and (p_org_id is null or n.org_id = p_org_id)
    and (n.membership_id is not null or b.id is not null or cs.id is not null)
  order by n.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;
revoke all on function public.get_my_notifications(uuid, integer) from public, anon;
grant execute on function public.get_my_notifications(uuid, integer) to authenticated;
