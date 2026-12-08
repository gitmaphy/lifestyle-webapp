-- Session 002: the max_users limit holds when two adds race for the last seat (ADR-005).
-- Two real connections (dblink) insert into the same company at the same time. The trigger locks
-- the company row, so the second insert must wait for the first and is then rejected.
-- dblink sessions commit, so this test creates and removes its own uniquely named data.
-- Its inserts and deletes are audited (session 005) and those audit rows stay in the local
-- database, because audit_log is append-only; no test counts audit rows globally.
-- The connection string uses the local stack's default dev password (local only, not a secret).
begin;
create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;
select plan(4);

-- Connect over the container's network address: loopback is "trust", and dblink requires a
-- password-checked connection for non-superusers.
create function pg_temp.conn_str() returns text language sql as $$
  select format('host=%s port=5432 dbname=postgres user=postgres password=postgres',
    host(coalesce(inet_server_addr(), '127.0.0.1'::inet)));
$$;
select extensions.dblink_connect('setup', pg_temp.conn_str());
select extensions.dblink_connect('c1', pg_temp.conn_str());
select extensions.dblink_connect('c2', pg_temp.conn_str());

-- Remove leftovers from an earlier run that failed before its cleanup.
create function pg_temp.cleanup() returns text language sql as $$
  select extensions.dblink_exec('setup', $c$
    delete from public.organizations where id = 'd0000000-0000-0000-0000-0000000000cc';
    delete from auth.users where id in ('c0000000-0000-0000-0000-0000000000c1', 'c0000000-0000-0000-0000-0000000000c2');
  $c$);
$$;
select pg_temp.cleanup();

select extensions.dblink_exec('setup', $$
  insert into auth.users (id, email) values
    ('c0000000-0000-0000-0000-0000000000c1', 'race-1@example.test'),
    ('c0000000-0000-0000-0000-0000000000c2', 'race-2@example.test');
  insert into public.organizations (id, slug, name, max_users)
    values ('d0000000-0000-0000-0000-0000000000cc', 'race-club', 'Race Club', 1);
$$);

-- c1 takes the last seat but does not commit yet.
select extensions.dblink_exec('c1', 'begin');
select extensions.dblink_exec('c1', $$
  insert into public.org_members (org_id, user_id, role)
  values ('d0000000-0000-0000-0000-0000000000cc', 'c0000000-0000-0000-0000-0000000000c1', 'member')
$$);

-- c2 tries the same seat concurrently.
select extensions.dblink_send_query('c2', $$
  insert into public.org_members (org_id, user_id, role)
  values ('d0000000-0000-0000-0000-0000000000cc', 'c0000000-0000-0000-0000-0000000000c2', 'member')
$$);
select pg_sleep(0.5);

select ok(
  extensions.dblink_is_busy('c2') = 1,
  'the second add waits on the company row lock instead of racing past the limit check'
);

select extensions.dblink_exec('c1', 'commit');

-- Drain c2's result, then confirm it is no longer waiting.
select count(*) from extensions.dblink_get_result('c2', false) as t(status text);
select count(*) from extensions.dblink_get_result('c2', false) as t(status text);
select is(extensions.dblink_is_busy('c2'), 0, 'the second add finishes once the first commits');
select matches(
  extensions.dblink_error_message('c2'),
  'reached its limit of 1 users',
  'the second add is rejected with the limit message'
);
select is(
  (select n from extensions.dblink('setup', $$
     select count(*)::int from public.org_members
     where org_id = 'd0000000-0000-0000-0000-0000000000cc' and status = 'active'
   $$) as t(n int)),
  1,
  'exactly one user holds the last seat'
);

-- Clean up the committed test data.
select pg_temp.cleanup();
select extensions.dblink_disconnect('c1');
select extensions.dblink_disconnect('c2');
select extensions.dblink_disconnect('setup');

select * from finish();
rollback;
