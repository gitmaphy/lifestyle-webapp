-- Session 018: pay at the club (ADR-022). Who records payments and refunds, amounts worked out by
-- the database, full amount only, refunds never more than paid, immutable rows, moves keep the
-- payment, cancelled-after-paying shows a refund due, members see only their own, other clubs
-- see nothing, suspended clubs can't record, company deletion still cascades.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

insert into auth.users (id, email) values
  ('c1800000-0000-0000-0000-000000000001', 'pay-owner@example.test'),
  ('c1800000-0000-0000-0000-000000000002', 'pay-staff@example.test'),
  ('c1800000-0000-0000-0000-000000000003', 'pay-member@example.test'),
  ('c1800000-0000-0000-0000-000000000004', 'pay-member2@example.test'),
  ('c1800000-0000-0000-0000-000000000005', 'pay-other-owner@example.test'),
  ('c1800000-0000-0000-0000-000000000006', 'pay-admin@example.test');
insert into public.organizations (id, slug, name, timezone) values
  ('d1800000-0000-0000-0000-00000000000a', 'pay-club-a', 'Payment Club A', 'Asia/Manila'),
  ('d1800000-0000-0000-0000-00000000000b', 'pay-club-b', 'Payment Club B', 'Asia/Manila');
insert into public.org_features (org_id, facility_type, enabled) values
  ('d1800000-0000-0000-0000-00000000000a', 'tennis', true);
insert into public.org_members (org_id, user_id, role) values
  ('d1800000-0000-0000-0000-00000000000a', 'c1800000-0000-0000-0000-000000000001', 'owner'),
  ('d1800000-0000-0000-0000-00000000000a', 'c1800000-0000-0000-0000-000000000002', 'staff'),
  ('d1800000-0000-0000-0000-00000000000a', 'c1800000-0000-0000-0000-000000000003', 'member'),
  ('d1800000-0000-0000-0000-00000000000a', 'c1800000-0000-0000-0000-000000000004', 'member'),
  ('d1800000-0000-0000-0000-00000000000a', 'c1800000-0000-0000-0000-000000000006', 'admin'),
  ('d1800000-0000-0000-0000-00000000000b', 'c1800000-0000-0000-0000-000000000005', 'owner');
insert into public.org_settings (org_id, advance_days, cancel_cutoff_hours, max_hours_per_day, multi_day_enabled)
  values ('d1800000-0000-0000-0000-00000000000a', 30, 0, 8, true)
  on conflict (org_id) do update set advance_days = 30, cancel_cutoff_hours = 0, max_hours_per_day = 8,
    multi_day_enabled = true;
insert into public.facilities (id, org_id, facility_type, name) values
  ('e1800000-0000-0000-0000-000000000001', 'd1800000-0000-0000-0000-00000000000a', 'tennis', 'Courts');
insert into public.resources (id, org_id, facility_id, name) values
  ('f1800000-0000-0000-0000-000000000001', 'd1800000-0000-0000-0000-00000000000a', 'e1800000-0000-0000-0000-000000000001', 'Court 1'),
  ('f1800000-0000-0000-0000-000000000002', 'd1800000-0000-0000-0000-00000000000a', 'e1800000-0000-0000-0000-000000000001', 'Court 2');
insert into public.operating_hours (org_id, facility_id, weekday, open_time, close_time)
  select 'd1800000-0000-0000-0000-00000000000a', 'e1800000-0000-0000-0000-000000000001', d, '06:00', '22:00' from generate_series(1, 7) d;
insert into public.price_rules (org_id, facility_id, weekdays, start_time, end_time, audience, price_per_hour) values
  ('d1800000-0000-0000-0000-00000000000a', 'e1800000-0000-0000-0000-000000000001', '{1,2,3,4,5,6,7}', '06:00', '22:00', 'non_member', 500);
insert into public.membership_plans (id, org_id, name, kind, price, currency) values
  ('91800000-0000-0000-0000-000000000001', 'd1800000-0000-0000-0000-00000000000a', 'Annual', 'annual', 9000, 'PHP');
insert into public.membership_plan_features (plan_id, org_id, facility_type, free_hours) values
  ('91800000-0000-0000-0000-000000000001', 'd1800000-0000-0000-0000-00000000000a', 'tennis', 0);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
$$;
create function pg_temp.slot(p_court int, p_days int, p_hour int) returns jsonb language sql stable as $$
  select jsonb_build_object('resource_id', 'f1800000-0000-0000-0000-00000000000' || p_court,
    'start', (((now() at time zone 'Asia/Manila')::date + p_days) + make_time(p_hour, 0, 0)) at time zone 'Asia/Manila',
    'end', (((now() at time zone 'Asia/Manila')::date + p_days) + make_time(p_hour + 1, 0, 0)) at time zone 'Asia/Manila');
$$;
create temp table ids (k text primary key, id uuid);
create function pg_temp.booking(p_key text) returns uuid language sql stable as $$
  select b.id from public.bookings b where b.booking_group_id = (select id from ids where k = p_key)
  order by b.created_at limit 1;
$$;
create function pg_temp.state(p_booking uuid) returns text language sql stable as $$
  select state from public.get_payment_states('d1800000-0000-0000-0000-00000000000a', array[p_booking]);
$$;
grant all on ids to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

------------------------------------------------------------------ bookings to pay for
select pg_temp.act_as('c1800000-0000-0000-0000-000000000003');
insert into ids select 'g1', public.create_booking_group('d1800000-0000-0000-0000-00000000000a',
  jsonb_build_array(pg_temp.slot(1, 2, 9)));
insert into ids select 'g2', public.create_booking_group('d1800000-0000-0000-0000-00000000000a',
  jsonb_build_array(pg_temp.slot(1, 3, 9), pg_temp.slot(2, 3, 9)));
insert into ids select 'b1', pg_temp.booking('g1');
select is(pg_temp.state(pg_temp.booking('g1')), 'unpaid', 'a new booking is confirmed and unpaid');

------------------------------------------------------------------ who records payments
select throws_ok($$select public.record_payment(500, 'cash', pg_temp.booking('g1'))$$, '42501', null,
  'a member cannot record a payment');
select throws_ok($$insert into public.payments (org_id, booking_group_id, amount, currency, method, recorded_by)
  values ('d1800000-0000-0000-0000-00000000000a', (select id from ids where k = 'g1'), 500, 'PHP', 'cash',
          'c1800000-0000-0000-0000-000000000003')$$, '42501', null, 'nobody inserts payments directly');
select pg_temp.act_as('c1800000-0000-0000-0000-000000000005');
select throws_ok($$select public.record_payment(500, 'cash', (select id from ids where k = 'b1'))$$, '42501', null,
  'another club''s owner cannot record a payment');

select pg_temp.act_as('c1800000-0000-0000-0000-000000000002');
select throws_ok($$select public.record_payment(400, 'cash', pg_temp.booking('g1'))$$, '22023',
  'The amount owed is now 500.00.', 'the amount must be exactly what is owed (no part payments)');
select throws_ok($$select public.record_payment(500, 'cash', pg_temp.booking('g1'), p_reference => repeat('x', 81))$$,
  '22023', null, 'references are at most 80 characters');
select lives_ok($$insert into ids select 'p1', public.record_payment(500, 'cash', pg_temp.booking('g1'))$$,
  'front desk records a cash payment');
select results_eq($$select amount, currency, method::text, user_id, recorded_by from public.payments where id = (select id from ids where k = 'p1')$$,
  $$values (500.00::numeric, 'PHP'::text, 'cash'::text, 'c1800000-0000-0000-0000-000000000003'::uuid, 'c1800000-0000-0000-0000-000000000002'::uuid)$$,
  'the payment carries amount, currency, method, member and who recorded it');
select is(pg_temp.state(pg_temp.booking('g1')), 'paid', 'the booking shows as paid');
select throws_ok($$select public.record_payment(500, 'cash', pg_temp.booking('g1'))$$, '22023', 'Nothing is owed.',
  'a paid booking cannot be paid twice');
select lives_ok($$insert into ids select 'p2', public.record_payment(1000, 'ewallet', pg_temp.booking('g2'), p_reference => ' GC-123 ')$$,
  'a two-court reservation is paid as a whole, with a reference');
select is((select reference from public.payments where id = (select id from ids where k = 'p2')), 'GC-123',
  'the reference is trimmed');
select throws_ok($$update public.payments set amount = 1 where id = (select id from ids where k = 'p1')$$, '42501', null,
  'staff cannot edit a payment');

------------------------------------------------------------------ immutable even for the database owner
reset role;
select throws_ok($$update public.payments set amount = 1 where id = (select id from ids where k = 'p1')$$, 'P0001', null,
  'payments cannot be updated by anyone');
select throws_ok($$delete from public.payments where id = (select id from ids where k = 'p1')$$, 'P0001', null,
  'payments cannot be deleted while the club exists');

------------------------------------------------------------------ refunds
select pg_temp.act_as('c1800000-0000-0000-0000-000000000002');
select throws_ok($$select public.record_refund((select id from ids where k = 'p1'), 100, 'Rain')$$, '42501', null,
  'front desk cannot record refunds');
select pg_temp.act_as('c1800000-0000-0000-0000-000000000006');
select throws_ok($$select public.record_refund((select id from ids where k = 'p1'), 100, '  ')$$, '22023', null,
  'a refund needs a reason');
select throws_ok($$select public.record_refund((select id from ids where k = 'p1'), 600, 'Rain')$$, '22023',
  'A refund can be up to 500.00.', 'a refund cannot be more than was paid');
select throws_ok($$select public.record_refund((select id from ids where k = 'p1'), 0.005, 'Rain')$$, '22023', null,
  'refunds are whole centavos');
select lives_ok($$insert into ids select 'r1', public.record_refund((select id from ids where k = 'p1'), 200, 'Court light broken')$$,
  'an admin refunds part of a payment');
select throws_ok($$select public.record_refund((select id from ids where k = 'p1'), 300.01, 'Again')$$, '22023',
  'A refund can be up to 300.00.', 'two refunds together cannot exceed the payment');
select is(pg_temp.state(pg_temp.booking('g1')), 'part_paid', 'after a part refund the booking is part paid');
select throws_ok($$update public.refunds set amount = 1$$, '42501', null, 'refunds cannot be edited');
select pg_temp.act_as('c1800000-0000-0000-0000-000000000002');
select lives_ok($$select public.record_payment(200, 'card', pg_temp.booking('g1'))$$,
  'the balance can be paid again (correction by a new entry)');
select is(pg_temp.state(pg_temp.booking('g1')), 'paid', 'paid again');

------------------------------------------------------------------ moves and cancels
select lives_ok($$select public.staff_move_booking(pg_temp.booking('g2'),
  'f1800000-0000-0000-0000-000000000001', (pg_temp.slot(1, 4, 15)->>'start')::timestamptz,
  (pg_temp.slot(1, 4, 15)->>'end')::timestamptz)$$, 'front desk moves one court of a paid reservation');
select is((select state from public.get_payment_states('d1800000-0000-0000-0000-00000000000a',
  array(select b.id from public.bookings b join public.booking_groups g on g.id = b.booking_group_id
        where g.payment_group_id = (select id from ids where k = 'g2') and b.status = 'confirmed'))
  group by state), 'paid', 'a moved booking stays paid with its reservation');
select lives_ok($$select public.cancel_booking(pg_temp.booking('g1'))$$, 'a paid booking is cancelled');
select results_eq($$select amount_due, paid, refunded, state from public.get_payment_states('d1800000-0000-0000-0000-00000000000a', array[pg_temp.booking('g1')])$$,
  $$values (0.00::numeric, 700.00::numeric, 200.00::numeric, 'refund_due'::text)$$,
  'cancelled after paying shows a refund due');

------------------------------------------------------------------ walk-ins and memberships
select lives_ok($$insert into ids select 'w1', public.create_booking_group('d1800000-0000-0000-0000-00000000000a',
  jsonb_build_array(pg_temp.slot(2, 5, 10)), null, 'Guest 1')$$, 'front desk books a walk-in');
select lives_ok($$select public.record_payment(500, 'cash', pg_temp.booking('w1'))$$, 'and records the walk-in''s payment');
select pg_temp.act_as('c1800000-0000-0000-0000-000000000001');
select lives_ok($$insert into ids select 'm1', public.assign_membership('d1800000-0000-0000-0000-00000000000a',
  'c1800000-0000-0000-0000-000000000004', '91800000-0000-0000-0000-000000000001', (now() at time zone 'Asia/Manila')::date)$$,
  'owner sells a membership');
select lives_ok($$select public.record_payment(9000, 'bank_transfer', p_membership_id => (select id from ids where k = 'm1'))$$,
  'owner records the membership payment');
select is((select state from public.get_payment_states('d1800000-0000-0000-0000-00000000000a', '{}', array[(select id from ids where k = 'm1')])),
  'paid', 'the membership shows as paid');
select is((select count(*)::int from public.get_payment_history(pg_temp.booking('g1'))), 3,
  'staff see the payment history (two payments and a refund)');

------------------------------------------------------------------ who reads
select pg_temp.act_as('c1800000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.payments), 3, 'a member reads only their own payments');
select is((select count(*)::int from public.get_payment_history(pg_temp.booking('g1'))), 0,
  'members do not see staff payment history');
select pg_temp.act_as('c1800000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.get_payment_states('d1800000-0000-0000-0000-00000000000a',
  array[(select b.id from public.bookings b where b.user_id = 'c1800000-0000-0000-0000-000000000003' limit 1)])), 0,
  'another member cannot see someone else''s payment state');
select pg_temp.act_as('c1800000-0000-0000-0000-000000000005');
select is((select count(*)::int from public.payments) + (select count(*)::int from public.refunds), 0,
  'another club sees no payments or refunds');

------------------------------------------------------------------ suspended club, company deletion
reset role;
update public.organizations set status = 'suspended' where id = 'd1800000-0000-0000-0000-00000000000a';
select pg_temp.act_as('c1800000-0000-0000-0000-000000000002');
select throws_ok($$select public.record_payment(500, 'cash', pg_temp.booking('g1'))$$, '42501', null,
  'a suspended club cannot record payments');
reset role;
select lives_ok($$delete from public.organizations where id = 'd1800000-0000-0000-0000-00000000000a'$$,
  'deleting a company still removes its payments');

select * from finish();
rollback;
