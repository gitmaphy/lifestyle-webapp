-- Session 011: two members book the same court and time at the same moment (ADR-002).
-- Two real connections (dblink). Exactly one booking wins; the other gets "just booked".
-- dblink sessions commit, so this test creates and removes its own uniquely named data.
-- The connection string uses the local stack's default dev password (local only, not a secret).
begin;
create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;
select plan(5);

create function pg_temp.conn_str() returns text language sql as $$
  select format('host=%s port=5432 dbname=postgres user=postgres password=postgres',
    host(coalesce(inet_server_addr(), '127.0.0.1'::inet)));
$$;
select extensions.dblink_connect('setup', pg_temp.conn_str());
select extensions.dblink_connect('c1', pg_temp.conn_str());
select extensions.dblink_connect('c2', pg_temp.conn_str());

create function pg_temp.cleanup() returns text language sql as $$
  select extensions.dblink_exec('setup', $c$
    delete from public.organizations where id = 'dc000000-0000-0000-0000-0000000000cc';
    delete from auth.users where id in ('cc000000-0000-0000-0000-0000000000c1', 'cc000000-0000-0000-0000-0000000000c2');
  $c$);
$$;
select pg_temp.cleanup();

select extensions.dblink_exec('setup', $$
  insert into auth.users (id, email) values
    ('cc000000-0000-0000-0000-0000000000c1', 'slot-race-1@example.test'),
    ('cc000000-0000-0000-0000-0000000000c2', 'slot-race-2@example.test');
  insert into public.organizations (id, slug, name, timezone)
    values ('dc000000-0000-0000-0000-0000000000cc', 'slot-race-club', 'Slot Race Club', 'Asia/Manila');
  insert into public.org_features (org_id, facility_type, enabled)
    values ('dc000000-0000-0000-0000-0000000000cc', 'pickleball', true);
  insert into public.org_members (org_id, user_id, role) values
    ('dc000000-0000-0000-0000-0000000000cc', 'cc000000-0000-0000-0000-0000000000c1', 'member'),
    ('dc000000-0000-0000-0000-0000000000cc', 'cc000000-0000-0000-0000-0000000000c2', 'member');
  insert into public.facilities (id, org_id, facility_type, name)
    values ('ec000000-0000-0000-0000-0000000000cc', 'dc000000-0000-0000-0000-0000000000cc', 'pickleball', 'Hall');
  insert into public.resources (id, org_id, facility_id, name)
    values ('fc000000-0000-0000-0000-0000000000cc', 'dc000000-0000-0000-0000-0000000000cc', 'ec000000-0000-0000-0000-0000000000cc', 'Court 1');
  insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
    select 'dc000000-0000-0000-0000-0000000000cc', 'ec000000-0000-0000-0000-0000000000cc', d, '06:00', '22:00'
    from generate_series(1, 7) d;
  insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour)
    values ('dc000000-0000-0000-0000-0000000000cc', 'ec000000-0000-0000-0000-0000000000cc', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'member', 200);
  insert into public.membership_plans (id, org_id, name, kind, price, currency)
    values ('9c000000-0000-0000-0000-0000000000cc', 'dc000000-0000-0000-0000-0000000000cc', 'Test plan', 'annual', 0, 'PHP');
  insert into public.memberships (org_id, user_id, plan_id, starts_on, ends_on, price, currency)
    select 'dc000000-0000-0000-0000-0000000000cc', u, '9c000000-0000-0000-0000-0000000000cc', current_date - 30, current_date + 300, 0, 'PHP'
    from unnest(array['cc000000-0000-0000-0000-0000000000c1', 'cc000000-0000-0000-0000-0000000000c2']::uuid[]) u;
$$);

-- The same slot, 3 days ahead at 9:00 club time.
create function pg_temp.book_sql() returns text language sql stable as $$
  select format($f$select public.create_booking_group('dc000000-0000-0000-0000-0000000000cc',
    jsonb_build_array(jsonb_build_object('resource_id', 'fc000000-0000-0000-0000-0000000000cc', 'start', %L::timestamptz, 'end', %L::timestamptz)))$f$,
    (((now() at time zone 'Asia/Manila')::date + 3) + time '09:00') at time zone 'Asia/Manila',
    (((now() at time zone 'Asia/Manila')::date + 3) + time '10:00') at time zone 'Asia/Manila');
$$;
create function pg_temp.sign_in(p_conn text, p_user text) returns text language sql as $$
  select v from extensions.dblink(p_conn, format(
    $f$select set_config('request.jwt.claims', '{"sub": "%s", "role": "authenticated", "aal": "aal1"}', false)$f$, p_user))
    as t(v text);
  select extensions.dblink_exec(p_conn, 'set role authenticated');
$$;
select pg_temp.sign_in('c1', 'cc000000-0000-0000-0000-0000000000c1');
select pg_temp.sign_in('c2', 'cc000000-0000-0000-0000-0000000000c2');

-- Member 1 books but doesn't commit yet; member 2 books the same slot at the same time.
select extensions.dblink_exec('c1', 'begin');
select count(*) from extensions.dblink('c1', pg_temp.book_sql()) as t(id uuid);
select extensions.dblink_send_query('c2', pg_temp.book_sql());
select pg_sleep(0.5);
select ok(extensions.dblink_is_busy('c2') = 1, 'the second booking waits for the first instead of racing past the checks');

select extensions.dblink_exec('c1', 'commit');
select count(*) from extensions.dblink_get_result('c2', false) as t(id uuid);
select count(*) from extensions.dblink_get_result('c2', false) as t(id uuid);
select is(extensions.dblink_is_busy('c2'), 0, 'the second booking finishes once the first commits');
select matches(extensions.dblink_error_message('c2'), 'was just booked by someone else',
  'the second booking is told the slot was just taken');
select is((select n from extensions.dblink('setup', $$
    select count(*)::int from public.bookings where resource_id = 'fc000000-0000-0000-0000-0000000000cc'
  $$) as t(n int)), 1, 'exactly one booking exists for the slot');
select is((select u from extensions.dblink('setup', $$
    select user_id::text from public.bookings where resource_id = 'fc000000-0000-0000-0000-0000000000cc'
  $$) as t(u text)), 'cc000000-0000-0000-0000-0000000000c1', 'the first member got it');

select extensions.dblink_exec('c1', 'reset role');
select extensions.dblink_exec('c2', 'reset role');
select pg_temp.cleanup();
select extensions.dblink_disconnect('c1');
select extensions.dblink_disconnect('c2');
select extensions.dblink_disconnect('setup');

select * from finish();
rollback;
