-- Session 023: club feed (ADR-026). Who can post, pin and archive; members read live posts only;
-- another club sees nothing; photos only from the club's own folder; nothing is deleted.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('c2300000-0000-0000-0000-000000000001', 'fd-owner@example.test'),
  ('c2300000-0000-0000-0000-000000000002', 'fd-staff@example.test'),
  ('c2300000-0000-0000-0000-000000000003', 'fd-coach@example.test'),
  ('c2300000-0000-0000-0000-000000000004', 'fd-member@example.test'),
  ('c2300000-0000-0000-0000-000000000005', 'fd-other@example.test');
insert into public.organizations (id, slug, name) values
  ('d2300000-0000-0000-0000-00000000000a', 'fd-club-a', 'Feed Club A'),
  ('d2300000-0000-0000-0000-00000000000b', 'fd-club-b', 'Feed Club B');
insert into public.org_members (org_id, user_id, role) values
  ('d2300000-0000-0000-0000-00000000000a', 'c2300000-0000-0000-0000-000000000001', 'owner'),
  ('d2300000-0000-0000-0000-00000000000a', 'c2300000-0000-0000-0000-000000000002', 'staff'),
  ('d2300000-0000-0000-0000-00000000000a', 'c2300000-0000-0000-0000-000000000003', 'coach'),
  ('d2300000-0000-0000-0000-00000000000a', 'c2300000-0000-0000-0000-000000000004', 'member'),
  ('d2300000-0000-0000-0000-00000000000b', 'c2300000-0000-0000-0000-000000000005', 'owner');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
create temp table ids (k text primary key, id uuid);
create function pg_temp.id(p_k text) returns uuid language sql stable as $$ select id from ids where k = p_k; $$;
grant all on ids to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('c2300000-0000-0000-0000-000000000004');
select throws_ok($$select public.save_feed_post('d2300000-0000-0000-0000-00000000000a', 'Hello')$$, '42501', null, 'a member cannot post');
select throws_ok($$insert into public.feed_posts (org_id, body) values ('d2300000-0000-0000-0000-00000000000a', 'Hi')$$,
  '42501', null, 'or write the table directly');
select pg_temp.act_as('c2300000-0000-0000-0000-000000000003');
select throws_ok($$select public.save_feed_post('d2300000-0000-0000-0000-00000000000a', 'Hello')$$, '42501', null, 'a coach cannot post');

select pg_temp.act_as('c2300000-0000-0000-0000-000000000002');
select lives_ok($$insert into ids select 'desk', public.save_feed_post('d2300000-0000-0000-0000-00000000000a',
  'Courts 3 and 4 close early on Friday.', 'Early close')$$, 'front desk posts');
select throws_ok($$select public.save_feed_post('d2300000-0000-0000-0000-00000000000a', 'With a photo', null,
  'd2300000-0000-0000-0000-00000000000b/' || gen_random_uuid() || '.webp', 'Courts')$$, '22023', null,
  'a photo must come from the club''s own folder');
select throws_ok($$select public.save_feed_post('d2300000-0000-0000-0000-00000000000a', 'With a photo', null,
  'd2300000-0000-0000-0000-00000000000a/' || gen_random_uuid() || '.webp')$$, '22023', null, 'a photo needs a description');
select throws_ok($$select public.set_feed_post_state(pg_temp.id('desk'), true)$$, '42501', null, 'front desk cannot pin');

select pg_temp.act_as('c2300000-0000-0000-0000-000000000001');
select lives_ok($$insert into ids select 'owner', public.save_feed_post('d2300000-0000-0000-0000-00000000000a',
  'Welcome to the new booking app!', null, 'd2300000-0000-0000-0000-00000000000a/' || gen_random_uuid() || '.webp', 'The clubhouse')$$,
  'the owner posts with a photo');
select lives_ok($$select public.set_feed_post_state(pg_temp.id('owner'), true)$$, 'and pins it');

select pg_temp.act_as('c2300000-0000-0000-0000-000000000002');
select throws_ok($$select public.save_feed_post('d2300000-0000-0000-0000-00000000000a', 'Edited', null, null, null, pg_temp.id('owner'))$$,
  'P0002', null, 'front desk cannot edit someone else''s post');
select throws_ok($$select public.set_feed_post_state(pg_temp.id('owner'), null, true)$$, '42501', null,
  'or archive it');
select lives_ok($$select public.set_feed_post_state(pg_temp.id('desk'), null, true)$$, 'front desk archives their own');

select pg_temp.act_as('c2300000-0000-0000-0000-000000000004');
select results_eq($$select body, pinned from public.get_feed('d2300000-0000-0000-0000-00000000000a')$$,
  $$values ('Welcome to the new booking app!'::text, true)$$, 'members see live posts, pinned first');
select is((select count(*)::int from public.feed_posts), 1, 'archived posts are hidden from members');
select pg_temp.act_as('c2300000-0000-0000-0000-000000000005');
select is((select count(*)::int from public.feed_posts) + (select count(*)::int from public.get_feed('d2300000-0000-0000-0000-00000000000a')), 0,
  'another club sees nothing');
reset role;
select is((select count(*)::int from public.feed_posts where org_id = 'd2300000-0000-0000-0000-00000000000a'), 2,
  'archiving never deletes');

select * from finish();
rollback;
