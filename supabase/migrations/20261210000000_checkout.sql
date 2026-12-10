-- Session 013: live availability and My Bookings.

------------------------------------------------------------------------------------------------
-- Live availability (Realtime broadcast). When a booking or block changes, members of the club
-- get a message on the private topic 'availability:<org_id>' saying which court and time
-- changed. Never who: the payload has no user, price or status (CLAUDE.md §5.5).
------------------------------------------------------------------------------------------------
create function private.broadcast_availability()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record := coalesce(new, old);
begin
  perform realtime.send(
    jsonb_build_object(
      'resource_id', v_row.resource_id,
      'starts_at', lower(v_row.during),
      'ends_at', upper(v_row.during)
    ),
    'changed',
    'availability:' || v_row.org_id::text,
    true
  );
  return null;
end;
$$;
revoke all on function private.broadcast_availability() from public, anon, authenticated;

create trigger bookings_broadcast after insert or delete or update of status, during on public.bookings
  for each row execute function private.broadcast_availability();
create trigger resource_blocks_broadcast after insert or delete or update of during, resource_id on public.resource_blocks
  for each row execute function private.broadcast_availability();

-- Who may listen to a topic: active members of that club. Malformed topics are refused.
create function public.can_read_availability_topic(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  if p_topic is null or p_topic !~ '^availability:[0-9a-f-]{36}$' then
    return false;
  end if;
  v_org := substring(p_topic from 14)::uuid;
  return public.is_org_member(v_org);
end;
$$;
revoke all on function public.can_read_availability_topic(text) from public, anon;
grant execute on function public.can_read_availability_topic(text) to authenticated;

create policy availability_broadcast_read on realtime.messages
  for select to authenticated
  using (realtime.messages.extension = 'broadcast' and public.can_read_availability_topic(realtime.topic()));

------------------------------------------------------------------------------------------------
-- My Bookings: the signed-in person's own bookings at one club, with court and facility names
-- and whether they can still cancel online (before the club's cut-off). Runs as the caller, so
-- RLS applies (feature gate, club membership).
------------------------------------------------------------------------------------------------
create function public.get_my_bookings(p_org_id uuid)
returns table (
  id uuid,
  booking_group_id uuid,
  resource_name text,
  facility_name text,
  facility_type text,
  starts_at timestamptz,
  ends_at timestamptz,
  status public.booking_status,
  price numeric,
  currency text,
  can_cancel boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select b.id, b.booking_group_id, r.name, f.name, f.facility_type, lower(b.during), upper(b.during),
         b.status, b.price, b.currency,
         b.status in ('pending', 'confirmed')
           and lower(b.during) - make_interval(hours => s.cancel_cutoff_hours) > now()
           and public.org_is_active(b.org_id)
  from public.bookings b
  join public.resources r on r.id = b.resource_id
  join public.facilities f on f.id = r.facility_id
  join public.org_settings s on s.org_id = b.org_id
  where b.org_id = p_org_id and b.user_id = auth.uid()
  order by lower(b.during);
$$;
revoke all on function public.get_my_bookings(uuid) from public, anon;
grant execute on function public.get_my_bookings(uuid) to authenticated;
