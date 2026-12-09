-- ISS-014: the super admin reads a company's people only during a logged support visit.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('c4000000-0000-0000-0000-000000000001', 'support-super@example.test'),
  ('c4000000-0000-0000-0000-000000000002', 'support-owner-a@example.test'),
  ('c4000000-0000-0000-0000-000000000003', 'support-member-a@example.test'),
  ('c4000000-0000-0000-0000-000000000004', 'support-member-b@example.test');
insert into public.platform_admins (user_id) values ('c4000000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name) values
  ('d4000000-0000-0000-0000-00000000000a', 'support-club-a', 'Support Club A'),
  ('d4000000-0000-0000-0000-00000000000b', 'support-club-b', 'Support Club B');
insert into public.org_members (org_id, user_id, role) values
  ('d4000000-0000-0000-0000-00000000000a', 'c4000000-0000-0000-0000-000000000002', 'owner'),
  ('d4000000-0000-0000-0000-00000000000a', 'c4000000-0000-0000-0000-000000000003', 'member'),
  ('d4000000-0000-0000-0000-00000000000b', 'c4000000-0000-0000-0000-000000000004', 'member');

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

create function pg_temp.can_see_profile(p_user uuid) returns boolean
language sql as $$
  select exists (select 1 from public.profiles where id = p_user);
$$;

create function pg_temp.affected(p_sql text) returns integer
language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end;
$$;

------------------------------------------------------------------ before a support visit
select pg_temp.act_as('c4000000-0000-0000-0000-000000000001');
select ok(not pg_temp.can_see_profile('c4000000-0000-0000-0000-000000000003'),
  'super admin cannot read a member profile without a support visit');
select ok(pg_temp.can_see_profile('c4000000-0000-0000-0000-000000000001'),
  'super admin still reads their own profile');
select ok(not public.has_support_access('d4000000-0000-0000-0000-00000000000a'),
  'no support access before log_support_view');
select is((select count(*)::int from public.organizations where slug like 'support-club-%'), 2,
  'super admin still lists companies without a visit (platform record)');
select is((select count(*)::int from public.org_members
           where org_id = 'd4000000-0000-0000-0000-00000000000a'), 2,
  'super admin still manages company users without a visit (ADR-005)');
select is(pg_temp.affected($q$update public.profiles set full_name = 'Changed'
  where id = 'c4000000-0000-0000-0000-000000000003'$q$),
  0, 'super admin cannot edit another user''s profile');

------------------------------------------------------------------ during a support visit
select public.log_support_view('d4000000-0000-0000-0000-00000000000a', 'Ticket 1');
select ok(public.has_support_access('d4000000-0000-0000-0000-00000000000a'),
  'support access opens after a logged support view');
select ok(pg_temp.can_see_profile('c4000000-0000-0000-0000-000000000003'),
  'super admin reads the visited company''s member profiles');
select ok(not pg_temp.can_see_profile('c4000000-0000-0000-0000-000000000004'),
  'a visit to one company does not open another company');
reset role;

------------------------------------------------------------------ visit expiry and MFA
-- Age the visit past 30 minutes (append-only trigger is bypassed only for this test setup).
alter table public.audit_log disable trigger audit_log_no_update_delete;
update public.audit_log set created_at = now() - interval '31 minutes'
where action = 'support_view' and org_id = 'd4000000-0000-0000-0000-00000000000a';
alter table public.audit_log enable trigger audit_log_no_update_delete;

select pg_temp.act_as('c4000000-0000-0000-0000-000000000001');
select ok(not pg_temp.can_see_profile('c4000000-0000-0000-0000-000000000003'),
  'support access lapses 30 minutes after the last logged view');
select public.log_support_view('d4000000-0000-0000-0000-00000000000a');
reset role;

select pg_temp.act_as('c4000000-0000-0000-0000-000000000001', 'aal1');
select ok(not public.has_support_access('d4000000-0000-0000-0000-00000000000a'),
  'support access needs an MFA-verified session');
reset role;

------------------------------------------------------------------ company roles unchanged
select pg_temp.act_as('c4000000-0000-0000-0000-000000000002');
select ok(pg_temp.can_see_profile('c4000000-0000-0000-0000-000000000003'),
  'owner still reads their company''s member profiles');
reset role;

select * from finish();
rollback;
