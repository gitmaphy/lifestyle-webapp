------------------------------------------------------------------------------------------------
-- Session 015: in-app notifications and booking reminders.
-- A notification holds ids only (no names, courts, times or prices); the text is built when the
-- owner reads it, through RLS, so a disabled feature or a removed member hides it too.
------------------------------------------------------------------------------------------------
create type public.notification_kind as enum (
  'booking_confirmed',
  'booking_cancelled',
  'booking_moved',
  'booking_reminder'
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.notification_kind not null,
  booking_group_id uuid,
  booking_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  foreign key (booking_group_id, org_id) references public.booking_groups (id, org_id) on delete cascade,
  foreign key (booking_id) references public.bookings (id) on delete cascade,
  constraint notifications_has_subject check (booking_group_id is not null or booking_id is not null)
);
create index notifications_group on public.notifications (booking_group_id) where booking_group_id is not null;
create index notifications_booking on public.notifications (booking_id) where booking_id is not null;
create index notifications_user_created on public.notifications (user_id, created_at desc);
-- One reminder per booking, even if the job runs twice.
create unique index notifications_one_reminder on public.notifications (booking_id)
  where kind = 'booking_reminder';

alter table public.notifications enable row level security;
-- Own rows only. Written only by triggers / definer functions; read state via mark RPC.
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.notifications from public, anon, authenticated;
grant select on public.notifications to authenticated;

------------------------------------------------------------------------------------------------
-- Live: a private broadcast per person ("notifications:<user_id>") with no payload; the app
-- refetches. Only that person may listen.
------------------------------------------------------------------------------------------------
create function private.broadcast_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send('{}'::jsonb, 'new', 'notifications:' || new.user_id::text, true);
  return null;
end;
$$;
revoke all on function private.broadcast_notification() from public, anon, authenticated;
create trigger notifications_broadcast after insert on public.notifications
  for each row execute function private.broadcast_notification();

create policy notifications_broadcast_read on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and realtime.topic() = 'notifications:' || (select auth.uid())::text
  );

------------------------------------------------------------------------------------------------
-- Booking events. A multi-slot reservation gives one "confirmed" notification per group (the
-- booking RPC inserts slot by slot, so later inserts of the same group are skipped).
-- Walk-ins (no user) get none. A staff move gives one "moved" instead of cancelled + confirmed.
------------------------------------------------------------------------------------------------
create function private.notify_bookings_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('app.booking_move', true), '') = 'on' then
    return null;
  end if;
  insert into public.notifications (org_id, user_id, kind, booking_group_id)
  select distinct n.org_id, n.user_id, 'booking_confirmed'::public.notification_kind, n.booking_group_id
  from new_rows n
  where n.user_id is not null and n.status = 'confirmed'
    and not exists (
      select 1 from public.notifications x
      where x.booking_group_id = n.booking_group_id and x.kind = 'booking_confirmed'
    );
  return null;
end;
$$;
revoke all on function private.notify_bookings_created() from public, anon, authenticated;
create trigger bookings_notify_created after insert on public.bookings
  referencing new table as new_rows
  for each statement execute function private.notify_bookings_created();

create function private.notify_booking_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is null or coalesce(current_setting('app.booking_move', true), '') = 'on' then
    return null;
  end if;
  if new.status = 'cancelled' and old.status in ('pending', 'confirmed') then
    insert into public.notifications (org_id, user_id, kind, booking_id)
    values (new.org_id, new.user_id, 'booking_cancelled', new.id);
  elsif new.status = 'confirmed' and old.status = 'pending' and not exists (
    select 1 from public.notifications x
    where x.booking_group_id = new.booking_group_id and x.kind = 'booking_confirmed'
  ) then
    insert into public.notifications (org_id, user_id, kind, booking_group_id)
    values (new.org_id, new.user_id, 'booking_confirmed', new.booking_group_id);
  end if;
  return null;
end;
$$;
revoke all on function private.notify_booking_status() from public, anon, authenticated;
create trigger bookings_notify_status after update of status on public.bookings
  for each row execute function private.notify_booking_status();

-- staff_move_booking: same as session 014, plus one "moved" notification for the member.
create or replace function public.staff_move_booking(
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
  v_group uuid;
  v_new_booking uuid;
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
  perform set_config('app.booking_move', 'on', true);
  update public.bookings
  set status = 'cancelled', hold_expires_at = null, cancelled_at = now(), cancelled_by = auth.uid()
  where id = p_booking_id;
  v_group := public.create_booking_group(
    v_booking.org_id,
    jsonb_build_array(jsonb_build_object('resource_id', p_resource_id, 'start', p_start, 'end', p_end)),
    v_booking.user_id,
    v_guest
  );
  perform set_config('app.booking_move', '', true);
  if v_booking.user_id is not null then
    select b.id into v_new_booking from public.bookings b where b.booking_group_id = v_group limit 1;
    insert into public.notifications (org_id, user_id, kind, booking_id)
    values (v_booking.org_id, v_booking.user_id, 'booking_moved', v_new_booking);
  end if;
  return v_group;
end;
$$;

------------------------------------------------------------------------------------------------
-- Reminders: confirmed bookings starting within the next 2 hours [Confirm ISS-019], booked at
-- least 2 hours ahead (no reminder for a court booked at the last minute). Idempotent.
-- p_now exists so tests can move time.
------------------------------------------------------------------------------------------------
create function private.send_booking_reminders(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.notifications (org_id, user_id, kind, booking_id)
  select b.org_id, b.user_id, 'booking_reminder', b.id
  from public.bookings b
  join public.organizations o on o.id = b.org_id and o.status = 'active'
  where b.status = 'confirmed'
    and b.user_id is not null
    and lower(b.during) > p_now
    and lower(b.during) <= p_now + interval '2 hours'
    and b.created_at <= lower(b.during) - interval '2 hours'
  on conflict (booking_id) where kind = 'booking_reminder' do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function private.send_booking_reminders(timestamptz) from public, anon, authenticated;
select cron.schedule('booking-reminders', '*/5 * * * *', 'select private.send_booking_reminders()');

------------------------------------------------------------------------------------------------
-- Reading: the caller's notifications with what the text needs. Runs as the caller, so the
-- bookings RLS applies (own bookings, feature on, still in the club).
------------------------------------------------------------------------------------------------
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
  by_staff boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select n.id, n.org_id, n.kind, n.created_at, n.read_at,
         r.name, lower(b.during), upper(b.during), s.slot_count,
         coalesce(n.kind = 'booking_cancelled' and b.cancelled_by is distinct from b.user_id, false)
  from public.notifications n
  cross join lateral (
    select count(*)::integer as slot_count,
           (array_agg(x.id order by lower(x.during), x.resource_id))[1] as first_id
    from public.bookings x
    where (n.booking_id is not null and x.id = n.booking_id)
       or (n.booking_id is null and x.booking_group_id = n.booking_group_id)
  ) s
  join public.bookings b on b.id = s.first_id
  join public.resources r on r.id = b.resource_id
  where n.user_id = (select auth.uid())
    and (p_org_id is null or n.org_id = p_org_id)
  order by n.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;
revoke all on function public.get_my_notifications(uuid, integer) from public, anon;
grant execute on function public.get_my_notifications(uuid, integer) to authenticated;

-- Mark read: the given ids, or all of the caller's notifications at a club (ids null).
create function public.mark_notifications_read(p_org_id uuid, p_ids uuid[] default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.notifications n
  set read_at = now()
  where n.user_id = auth.uid()
    and n.org_id = p_org_id
    and n.read_at is null
    and (p_ids is null or n.id = any (p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.mark_notifications_read(uuid, uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid, uuid[]) to authenticated;
