-- Session 017: the member and the front desk book for the same member at the same moment
-- with only 1 free hour left. Two real connections (dblink); the free hour is used once.
-- dblink sessions commit, so this test creates and removes its own uniquely named data.
-- The connection string uses the local stack's default dev password (local only, not a secret).
begin;
create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;
select plan(4);

create function pg_temp.conn_str() returns text language sql as $$
  select format('host=%s port=5432 dbname=postgres user=postgres password=postgres',
    host(coalesce(inet_server_addr(), '127.0.0.1'::inet)));
$$;
select extensions.dblink_connect('setup', pg_temp.conn_str());
select extensions.dblink_connect('c1', pg_temp.conn_str());
select extensions.dblink_connect('c2', pg_temp.conn_str());

create function pg_temp.cleanup() returns text language sql as $$
  select extensions.dblink_exec('setup', $c$
    delete from public.organizations where id = 'dd000000-0000-0000-0000-0000000000ee';
    delete from auth.users where id in ('ce000000-0000-0000-0000-0000000000e1', 'ce000000-0000-0000-0000-0000000000e2');
  $c$);
$$;
select pg_temp.cleanup();

select extensions.dblink_exec('setup', $$
  insert into auth.users (id, email) values
    ('ce000000-0000-0000-0000-0000000000e1', 'free-race-member@example.test'),
    ('ce000000-0000-0000-0000-0000000000e2', 'free-race-staff@example.test');
  insert into public.organizations (id, slug, name, timezone)
    values ('dd000000-0000-0000-0000-0000000000ee', 'free-race-club', 'Free Race Club', 'Asia/Manila');
  insert into public.org_features (org_id, facility_type, enabled)
    values ('dd000000-0000-0000-0000-0000000000ee', 'tennis', true);
  insert into public.org_members (org_id, user_id, role) values
    ('dd000000-0000-0000-0000-0000000000ee', 'ce000000-0000-0000-0000-0000000000e1', 'member'),
    ('dd000000-0000-0000-0000-0000000000ee', 'ce000000-0000-0000-0000-0000000000e2', 'staff');
  insert into public.facilities (id, org_id, facility_type, name)
    values ('ed000000-0000-0000-0000-0000000000ee', 'dd000000-0000-0000-0000-0000000000ee', 'tennis', 'Hall');
  insert into public.resources (id, org_id, facility_id, name) values
    ('fd000000-0000-0000-0000-0000000000e1', 'dd000000-0000-0000-0000-0000000000ee', 'ed000000-0000-0000-0000-0000000000ee', 'Court 1'),
    ('fd000000-0000-0000-0000-0000000000e2', 'dd000000-0000-0000-0000-0000000000ee', 'ed000000-0000-0000-0000-0000000000ee', 'Court 2');
  insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
    select 'dd000000-0000-0000-0000-0000000000ee', 'ed000000-0000-0000-0000-0000000000ee', d, '06:00', '22:00'
    from generate_series(1, 7) d;
  insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour)
    values ('dd000000-0000-0000-0000-0000000000ee', 'ed000000-0000-0000-0000-0000000000ee', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'member', 200);
  insert into public.membership_plans (id, org_id, name, kind, price, currency)
    values ('9d000000-0000-0000-0000-0000000000ee', 'dd000000-0000-0000-0000-0000000000ee', 'Annual', 'annual', 0, 'PHP');
  insert into public.membership_plan_features (plan_id, org_id, facility_type, free_hours)
    values ('9d000000-0000-0000-0000-0000000000ee', 'dd000000-0000-0000-0000-0000000000ee', 'tennis', 1);
  insert into public.memberships (org_id, user_id, plan_id, starts_on, ends_on, price, currency)
    values ('dd000000-0000-0000-0000-0000000000ee', 'ce000000-0000-0000-0000-0000000000e1', '9d000000-0000-0000-0000-0000000000ee',
            current_date - 30, current_date + 300, 0, 'PHP');
$$);

-- Same day and time (3 days ahead, 9:00), two courts: one by the member, one by the desk for them.
create function pg_temp.book_sql(p_court text, p_for text) returns text language sql stable as $$
  select format($f$select public.create_booking_group('dd000000-0000-0000-0000-0000000000ee',
    jsonb_build_array(jsonb_build_object('resource_id', %L, 'start', %L::timestamptz, 'end', %L::timestamptz)), %s)$f$,
    p_court,
    (((now() at time zone 'Asia/Manila')::date + 3) + time '09:00') at time zone 'Asia/Manila',
    (((now() at time zone 'Asia/Manila')::date + 3) + time '10:00') at time zone 'Asia/Manila',
    coalesce(quote_literal(p_for) || '::uuid', 'null'));
$$;
create function pg_temp.sign_in(p_conn text, p_user text) returns text language sql as $$
  select v from extensions.dblink(p_conn, format(
    $f$select set_config('request.jwt.claims', '{"sub": "%s", "role": "authenticated", "aal": "aal1"}', false)$f$, p_user))
    as t(v text);
  select extensions.dblink_exec(p_conn, 'set role authenticated');
$$;
select pg_temp.sign_in('c1', 'ce000000-0000-0000-0000-0000000000e1');
select pg_temp.sign_in('c2', 'ce000000-0000-0000-0000-0000000000e2');

select extensions.dblink_exec('c1', 'begin');
select count(*) from extensions.dblink('c1', pg_temp.book_sql('fd000000-0000-0000-0000-0000000000e1', null)) as t(id uuid);
select extensions.dblink_send_query('c2', pg_temp.book_sql('fd000000-0000-0000-0000-0000000000e2', 'ce000000-0000-0000-0000-0000000000e1'));
select pg_sleep(0.5);
select ok(extensions.dblink_is_busy('c2') = 1, 'the desk''s booking waits for the member''s');
select extensions.dblink_exec('c1', 'commit');
select count(*) from extensions.dblink_get_result('c2', false) as t(id uuid);
select count(*) from extensions.dblink_get_result('c2', false) as t(id uuid);
select is(extensions.dblink_is_busy('c2'), 0, 'both bookings finish');
select results_eq($$select p from extensions.dblink('setup', $q$
    select price from public.bookings b join public.resources r on r.id = b.resource_id
    where r.org_id = 'dd000000-0000-0000-0000-0000000000ee' order by price
  $q$) as t(p numeric)$$, $$values (0.00::numeric), (200.00::numeric)$$,
  'one booking is free, the other pays the member price');
select is((select n from extensions.dblink('setup', $$
    select sum(minutes)::int from public.entitlement_usage u
    join public.memberships m on m.id = u.membership_id where m.org_id = 'dd000000-0000-0000-0000-0000000000ee'
  $$) as t(n int)), 60, 'the free hour is used exactly once');

select extensions.dblink_exec('c1', 'reset role');
select extensions.dblink_exec('c2', 'reset role');
select pg_temp.cleanup();
select extensions.dblink_disconnect('c1');
select extensions.dblink_disconnect('c2');
select extensions.dblink_disconnect('setup');

select * from finish();
rollback;
