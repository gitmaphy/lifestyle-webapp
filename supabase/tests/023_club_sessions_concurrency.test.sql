-- Session 022: two members join a 1-place session at the same moment on two real connections
-- (dblink). Exactly one gets the place; the other is waitlisted. dblink sessions commit, so this
-- test creates and removes its own uniquely named data. Local stack's default dev password only.
begin;
create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;
select plan(3);

create function pg_temp.conn_str() returns text language sql as $$
  select format('host=%s port=5432 dbname=postgres user=postgres password=postgres',
    host(coalesce(inet_server_addr(), '127.0.0.1'::inet)));
$$;
select extensions.dblink_connect('setup', pg_temp.conn_str());
select extensions.dblink_connect('c1', pg_temp.conn_str());
select extensions.dblink_connect('c2', pg_temp.conn_str());

create function pg_temp.cleanup() returns text language sql as $$
  select extensions.dblink_exec('setup', $c$
    delete from public.organizations where id = 'dd220000-0000-0000-0000-0000000000ee';
    delete from auth.users where id in ('ce220000-0000-0000-0000-0000000000e1', 'ce220000-0000-0000-0000-0000000000e2');
  $c$);
$$;
select pg_temp.cleanup();
select extensions.dblink_exec('setup', $$
  insert into auth.users (id, email) values
    ('ce220000-0000-0000-0000-0000000000e1', 'place-race-1@example.test'),
    ('ce220000-0000-0000-0000-0000000000e2', 'place-race-2@example.test');
  insert into public.organizations (id, slug, name, timezone)
    values ('dd220000-0000-0000-0000-0000000000ee', 'place-race-club', 'Place Race Club', 'Asia/Manila');
  insert into public.org_features (org_id, facility_type, enabled)
    values ('dd220000-0000-0000-0000-0000000000ee', 'pickleball', true);
  insert into public.org_members (org_id, user_id, role) values
    ('dd220000-0000-0000-0000-0000000000ee', 'ce220000-0000-0000-0000-0000000000e1', 'member'),
    ('dd220000-0000-0000-0000-0000000000ee', 'ce220000-0000-0000-0000-0000000000e2', 'member');
  insert into public.facilities (id, org_id, facility_type, name)
    values ('ed220000-0000-0000-0000-0000000000ee', 'dd220000-0000-0000-0000-0000000000ee', 'pickleball', 'Hall');
  insert into public.club_sessions (id, org_id, facility_id, kind, title, during, capacity, price, currency)
    values ('5d220000-0000-0000-0000-0000000000ee', 'dd220000-0000-0000-0000-0000000000ee', 'ed220000-0000-0000-0000-0000000000ee',
            'open_play', 'Race', tstzrange(now() + interval '3 days', now() + interval '3 days 2 hours'), 1, 0, 'PHP');
$$);
create function pg_temp.sign_in(p_conn text, p_user text) returns text language sql as $$
  select v from extensions.dblink(p_conn, format(
    $f$select set_config('request.jwt.claims', '{"sub": "%s", "role": "authenticated", "aal": "aal1"}', false)$f$, p_user))
    as t(v text);
  select extensions.dblink_exec(p_conn, 'set role authenticated');
$$;
select pg_temp.sign_in('c1', 'ce220000-0000-0000-0000-0000000000e1');
select pg_temp.sign_in('c2', 'ce220000-0000-0000-0000-0000000000e2');

select extensions.dblink_exec('c1', 'begin');
select count(*) from extensions.dblink('c1', $$select public.join_session('5d220000-0000-0000-0000-0000000000ee')::text$$) as t(s text);
select extensions.dblink_send_query('c2', $$select public.join_session('5d220000-0000-0000-0000-0000000000ee')::text$$);
select pg_sleep(0.5);
select ok(extensions.dblink_is_busy('c2') = 1, 'the second join waits for the first');
select extensions.dblink_exec('c1', 'commit');
select count(*) from extensions.dblink_get_result('c2', false) as t(s text);
select count(*) from extensions.dblink_get_result('c2', false) as t(s text);
select is(extensions.dblink_is_busy('c2'), 0, 'both joins finish');
select results_eq($$select s from extensions.dblink('setup', $q$
    select status::text from public.session_attendees
    where session_id = '5d220000-0000-0000-0000-0000000000ee' order by status
  $q$) as t(s text)$$, $$values ('joined'::text), ('waitlisted'::text)$$,
  'exactly one place is given; the other member waits');

select extensions.dblink_exec('c1', 'reset role');
select extensions.dblink_exec('c2', 'reset role');
select pg_temp.cleanup();
select extensions.dblink_disconnect('c1');
select extensions.dblink_disconnect('c2');
select extensions.dblink_disconnect('setup');
select * from finish();
rollback;
