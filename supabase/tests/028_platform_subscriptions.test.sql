-- Session 027: platform subscriptions (ADR-030). Only the super admin manages plans, records
-- payments and changes billing settings; a payment uses the plan price from the database and
-- moves paid_until one cycle; payments are immutable; owners/admins see their own subscription
-- and get due reminders; members and staff don't; auto-suspend only when switched on.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email) values
  ('c2700000-0000-0000-0000-000000000001', 'sub-super@example.test'),
  ('c2700000-0000-0000-0000-000000000002', 'sub-owner@example.test'),
  ('c2700000-0000-0000-0000-000000000003', 'sub-staff@example.test'),
  ('c2700000-0000-0000-0000-000000000004', 'sub-owner-b@example.test');
insert into public.platform_admins (user_id) values ('c2700000-0000-0000-0000-000000000001');
insert into public.organizations (id, slug, name, timezone) values
  ('d2700000-0000-0000-0000-00000000000a', 'sub-club-a', 'Sub Club A', 'Asia/Manila'),
  ('d2700000-0000-0000-0000-00000000000b', 'sub-club-b', 'Sub Club B', 'Asia/Manila');
insert into public.org_members (org_id, user_id, role) values
  ('d2700000-0000-0000-0000-00000000000a', 'c2700000-0000-0000-0000-000000000002', 'owner'),
  ('d2700000-0000-0000-0000-00000000000a', 'c2700000-0000-0000-0000-000000000003', 'staff'),
  ('d2700000-0000-0000-0000-00000000000b', 'c2700000-0000-0000-0000-000000000004', 'owner');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create temp table today as select (now() at time zone 'Asia/Manila')::date d;
grant select on today to authenticated;

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
$$;

------------------------------------------------------------------ plans
select pg_temp.act_as('c2700000-0000-0000-0000-000000000001');
select lives_ok($$insert into ids select 'monthly', public.admin_upsert_platform_plan('Sub Basic', null, 1500, 'PHP', 'monthly', true)$$,
  'the super admin creates a monthly plan');
select lives_ok($$insert into ids select 'annual', public.admin_upsert_platform_plan('Sub Annual', 'Pay once a year', 15000, 'PHP', 'annual', true)$$,
  'and an annual plan');
select throws_ok($$select public.admin_upsert_platform_plan('sub basic', null, 10, 'PHP', 'monthly', true)$$,
  '23505', null, 'plan names are unique (any case)');
select throws_ok($$select public.admin_upsert_platform_plan('Sub Bad', null, -1, 'PHP', 'monthly', true)$$,
  '22023', null, 'prices cannot be negative');
select throws_ok($$select public.admin_upsert_platform_plan('Sub Bad', null, 1.234, 'PHP', 'monthly', true)$$,
  '22023', null, 'prices have at most 2 decimals');

------------------------------------------------------------------ payments
select throws_ok($$select public.admin_record_platform_payment('d2700000-0000-0000-0000-00000000000a', 'cash', null, (select d from today))$$,
  '22023', null, 'a company needs a plan before a payment');
select lives_ok($$select public.admin_set_company_plan('d2700000-0000-0000-0000-00000000000a', (select v from ids where k = 'monthly'))$$,
  'the super admin picks a plan for the company');
select is(public.admin_record_platform_payment('d2700000-0000-0000-0000-00000000000a', 'bank_transfer', 'REF-1', (select d from today)),
  ((select d from today) + interval '1 month')::date - 1,
  'the first payment covers one month from the payment day');
select is(public.admin_record_platform_payment('d2700000-0000-0000-0000-00000000000a', 'cash', null, (select d from today)),
  ((select d from today) + interval '2 months')::date - 1,
  'the next payment continues from paid until');
select results_eq($$select amount, currency::text from public.platform_payments where org_id = 'd2700000-0000-0000-0000-00000000000a' order by period_from$$,
  $$values (1500.00::numeric, 'PHP'), (1500.00::numeric, 'PHP')$$, 'the amount is the plan price from the database');
select throws_ok($$select public.admin_record_platform_payment('d2700000-0000-0000-0000-00000000000a', 'cash', null, (select d + 1 from today))$$,
  '22023', null, 'a payment date cannot be in the future');
select throws_ok($$update public.platform_payments set amount = 1 where org_id = 'd2700000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'payments cannot be changed through the API');
reset role;
select throws_ok($$update public.platform_payments set amount = 1 where org_id = 'd2700000-0000-0000-0000-00000000000a'$$,
  null, null, 'or by anyone in the database');
select pg_temp.act_as('c2700000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.audit_log where entity = 'platform_payments'
  and org_id = 'd2700000-0000-0000-0000-00000000000a'), 2, 'each payment is in the audit log');
select is((select count(*)::int from public.admin_billing_overview() where slug like 'sub-club-%'), 2, 'the overview lists both companies');
select is((select days_left from public.admin_billing_overview() where slug = 'sub-club-a'),
  (((select d from today) + interval '2 months')::date - 1) - (select d from today), 'with the days left');
select throws_ok($$select public.admin_save_billing_settings(true, 91)$$, '22023', null, 'grace is at most 90 days');

------------------------------------------------------------------ not the super admin
select pg_temp.act_as('c2700000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$select * from public.admin_billing_overview()$$, '42501', null, 'not without MFA');
select pg_temp.act_as('c2700000-0000-0000-0000-000000000002');
select throws_ok($$select public.admin_record_platform_payment('d2700000-0000-0000-0000-00000000000a', 'cash', null, (select d from today))$$,
  '42501', null, 'an owner cannot record their own payment');
select throws_ok($$select public.admin_set_company_plan('d2700000-0000-0000-0000-00000000000a', null)$$,
  '42501', null, 'or change their plan');
select is((select count(*)::int from public.platform_plans), 0, 'owners cannot read the plan list');
select is((select count(*)::int from public.platform_payments), 2, 'an owner sees their own company payments');
select is((select plan_name from public.get_my_subscription('d2700000-0000-0000-0000-00000000000a')), 'Sub Basic',
  'and their own subscription');
select is((select count(*)::int from public.get_my_subscription('d2700000-0000-0000-0000-00000000000b')), 0,
  'but not another company''s');
select pg_temp.act_as('c2700000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.get_my_subscription('d2700000-0000-0000-0000-00000000000a'))
  + (select count(*)::int from public.platform_payments), 0, 'front desk sees no subscription or payments');

------------------------------------------------------------------ reminders and auto-suspend
reset role;
update public.organizations set paid_until = (select d + 7 from today) where id = 'd2700000-0000-0000-0000-00000000000a';
update public.organizations set paid_until = (select d - 10 from today),
  platform_plan_id = (select v from ids where k = 'annual') where id = 'd2700000-0000-0000-0000-00000000000b';
select private.platform_billing_tick();
select private.platform_billing_tick();
select is((select count(*)::int from public.notifications where org_id = 'd2700000-0000-0000-0000-00000000000a' and kind = 'subscription_due'),
  1, '7 days before, the owner gets one reminder (not one per run), front desk none');
select is((select status::text from public.organizations where id = 'd2700000-0000-0000-0000-00000000000b'), 'active',
  'overdue companies stay active while auto-suspend is off');
update public.platform_billing_settings set auto_suspend = true, grace_days = 7;
select private.platform_billing_tick();
select is((select status::text from public.organizations where id = 'd2700000-0000-0000-0000-00000000000b'), 'suspended',
  'with auto-suspend on, a company past the grace period is suspended');
select is((select status::text from public.organizations where id = 'd2700000-0000-0000-0000-00000000000a'), 'active',
  'a company that is not due stays active');

select * from finish();
rollback;
