-- Session 018: pay at the club (ADR-022). Staff record payments and refunds; no provider yet.
-- Money rules (CLAUDE.md §5.3): numeric(12,2), currency on every row, amounts worked out by the
-- database, payments and refunds immutable (a mistake is corrected by a refund), refunds never
-- more than what was paid. Defaults approved by Bryan 2026-12-10.

create type public.payment_method as enum ('cash', 'card', 'ewallet', 'bank_transfer');

------------------------------------------------------------------------------------------------
-- What a payment pays for. A booking group is paid as a whole; when the front desk moves a
-- booking, the new group joins the old group's payment (payment_group_id), so a paid
-- reservation stays paid and only a price difference is owed or refunded.
------------------------------------------------------------------------------------------------
alter table public.booking_groups add column payment_group_id uuid;
update public.booking_groups set payment_group_id = id;
alter table public.booking_groups
  alter column payment_group_id set not null,
  add constraint booking_groups_payment_group_fk foreign key (payment_group_id, org_id)
    references public.booking_groups (id, org_id) on delete cascade;
create index booking_groups_payment_group_idx on public.booking_groups (payment_group_id);

create function private.default_payment_group()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.payment_group_id := coalesce(new.payment_group_id, new.id);
  return new;
end;
$$;
revoke all on function private.default_payment_group() from public, anon, authenticated;
create trigger booking_groups_default_payment_group
  before insert on public.booking_groups
  for each row execute function private.default_payment_group();

alter table public.memberships add constraint memberships_id_org_key unique (id, org_id);

------------------------------------------------------------------------------------------------
-- Tables
------------------------------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  -- The reservation (its payment group) or the membership paid for. Exactly one.
  booking_group_id uuid,
  membership_id uuid,
  -- Who it was for: the member, or null for a walk-in.
  user_id uuid references auth.users (id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  method public.payment_method not null,
  reference text check (char_length(reference) between 1 and 80),
  recorded_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (booking_group_id, org_id) references public.booking_groups (id, org_id) on delete cascade,
  foreign key (membership_id, org_id) references public.memberships (id, org_id) on delete cascade,
  check (num_nonnulls(booking_group_id, membership_id) = 1)
);
create index payments_group_idx on public.payments (booking_group_id) where booking_group_id is not null;
create index payments_membership_idx on public.payments (membership_id) where membership_id is not null;
create index payments_org_idx on public.payments (org_id, created_at desc);
create index payments_user_idx on public.payments (org_id, user_id);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  payment_id uuid not null,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  reason text not null check (char_length(reason) between 1 and 200),
  recorded_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (payment_id, org_id) references public.payments (id, org_id) on delete cascade
);
create index refunds_payment_idx on public.refunds (payment_id);

-- Immutable: no update ever; delete only when the whole company is deleted (cascade).
create function private.money_rows_are_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.organizations o where o.id = old.org_id) then
    return old;
  end if;
  raise exception '% rows can''t be changed or deleted; record a refund instead.', tg_table_name
    using errcode = 'P0001';
end;
$$;
revoke all on function private.money_rows_are_immutable() from public, anon, authenticated;

create function private.money_rows_no_truncate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% can''t be truncated.', tg_table_name using errcode = 'P0001';
end;
$$;
revoke all on function private.money_rows_no_truncate() from public, anon, authenticated;

create trigger payments_immutable before update or delete on public.payments
  for each row execute function private.money_rows_are_immutable();
create trigger payments_no_truncate before truncate on public.payments
  for each statement execute function private.money_rows_no_truncate();
create trigger refunds_immutable before update or delete on public.refunds
  for each row execute function private.money_rows_are_immutable();
create trigger refunds_no_truncate before truncate on public.refunds
  for each statement execute function private.money_rows_no_truncate();

create trigger payments_audit after insert on public.payments
  for each row execute function private.audit_row_change('id', '');
create trigger refunds_audit after insert on public.refunds
  for each row execute function private.audit_row_change('id', '');

------------------------------------------------------------------------------------------------
-- RLS: read only. Staff roles (and a logged support visit) read the club's payments; a member
-- reads their own. Writes only through the RPCs below.
------------------------------------------------------------------------------------------------
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
revoke all on public.payments, public.refunds from anon, authenticated;
grant select on public.payments, public.refunds to authenticated;

create policy payments_select on public.payments for select to authenticated
using (
  public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])
  or public.has_support_access(org_id)
  or (user_id = (select auth.uid()) and public.is_org_member(org_id))
);
create policy refunds_select on public.refunds for select to authenticated
using (exists (select 1 from public.payments p where p.id = payment_id));

------------------------------------------------------------------------------------------------
-- Amounts. Owed for a reservation = active bookings across its payment group; for a membership
-- = its price unless cancelled. Paid = payments minus refunds.
------------------------------------------------------------------------------------------------
create function private.group_amount_due(p_root uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(b.price), 0)::numeric(12, 2)
  from public.bookings b
  join public.booking_groups g on g.id = b.booking_group_id
  where g.payment_group_id = p_root and b.status in ('pending', 'confirmed');
$$;
revoke all on function private.group_amount_due(uuid) from public, anon, authenticated;

create function private.net_paid(p_root uuid, p_membership uuid)
returns table (paid numeric, refunded numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce((select sum(p.amount) from public.payments p
              where (p_root is not null and p.booking_group_id = p_root)
                 or (p_membership is not null and p.membership_id = p_membership)), 0)::numeric(12, 2),
    coalesce((select sum(r.amount) from public.refunds r join public.payments p on p.id = r.payment_id
              where (p_root is not null and p.booking_group_id = p_root)
                 or (p_membership is not null and p.membership_id = p_membership)), 0)::numeric(12, 2);
$$;
revoke all on function private.net_paid(uuid, uuid) from public, anon, authenticated;

create function private.payment_state(p_due numeric, p_net numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_net > p_due then 'refund_due'
    when p_due = 0 then 'nothing_due'
    when p_net = 0 then 'unpaid'
    when p_net < p_due then 'part_paid'
    else 'paid'
  end;
$$;
revoke all on function private.payment_state(numeric, numeric) from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- get_payment_states: one row per booking or membership asked for that the caller may see
-- (staff roles and support see the club's; anyone else only their own).
------------------------------------------------------------------------------------------------
create function public.get_payment_states(
  p_org_id uuid,
  p_booking_ids uuid[] default '{}',
  p_membership_ids uuid[] default '{}'
)
returns table (
  subject_id uuid,
  kind text,
  amount_due numeric,
  paid numeric,
  refunded numeric,
  currency text,
  state text
)
language sql
stable
security definer
set search_path = ''
as $$
  with staff as (
    select public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[])
        or public.has_support_access(p_org_id) as ok
  ),
  subjects as (
    select b.id as subject_id, 'booking'::text as kind, g.payment_group_id as root, null::uuid as mid,
           private.group_amount_due(g.payment_group_id) as due, b.currency, b.user_id
    from public.bookings b
    join public.booking_groups g on g.id = b.booking_group_id
    where b.org_id = p_org_id and b.id = any (p_booking_ids)
    union all
    select m.id, 'membership', null, m.id,
           case when m.status = 'cancelled' then 0 else m.price end::numeric(12, 2), m.currency::text, m.user_id
    from public.memberships m
    where m.org_id = p_org_id and m.id = any (p_membership_ids)
  )
  select s.subject_id, s.kind, s.due, n.paid, n.refunded, s.currency,
         private.payment_state(s.due, n.paid - n.refunded)
  from subjects s
  cross join staff
  cross join lateral private.net_paid(s.root, s.mid) n
  where staff.ok or (s.user_id = (select auth.uid()) and public.is_org_member(p_org_id));
$$;
revoke all on function public.get_payment_states(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.get_payment_states(uuid, uuid[], uuid[]) to authenticated;

------------------------------------------------------------------------------------------------
-- get_payment_history: payments and refunds for one booking (its whole payment group) or one
-- membership, oldest first. Staff roles and support only.
------------------------------------------------------------------------------------------------
create function public.get_payment_history(p_booking_id uuid default null, p_membership_id uuid default null)
returns table (
  entry_id uuid,
  entry_kind text,
  payment_id uuid,
  amount numeric,
  currency text,
  method public.payment_method,
  reference text,
  reason text,
  refundable numeric,
  recorded_by_name text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_root uuid;
begin
  if p_booking_id is not null then
    select b.org_id, g.payment_group_id into v_org, v_root
    from public.bookings b join public.booking_groups g on g.id = b.booking_group_id
    where b.id = p_booking_id;
  else
    select m.org_id into v_org from public.memberships m where m.id = p_membership_id;
  end if;
  if v_org is null
     or not (public.has_org_role(v_org, array['owner', 'admin', 'staff']::public.org_role[])
             or public.has_support_access(v_org)) then
    return;
  end if;
  return query
  select p.id, 'payment'::text, p.id, p.amount, p.currency, p.method, p.reference, null::text,
         (p.amount - coalesce((select sum(r.amount) from public.refunds r where r.payment_id = p.id), 0))::numeric(12, 2),
         coalesce(pr.full_name, 'Staff'), p.created_at
  from public.payments p
  left join public.profiles pr on pr.id = p.recorded_by
  where (v_root is not null and p.booking_group_id = v_root)
     or (p_membership_id is not null and p.membership_id = p_membership_id)
  union all
  select r.id, 'refund', r.payment_id, r.amount, r.currency, null, null, r.reason, null,
         coalesce(pr.full_name, 'Staff'), r.created_at
  from public.refunds r
  join public.payments p on p.id = r.payment_id
  left join public.profiles pr on pr.id = r.recorded_by
  where (v_root is not null and p.booking_group_id = v_root)
     or (p_membership_id is not null and p.membership_id = p_membership_id)
  order by 11, 2 desc;
end;
$$;
revoke all on function public.get_payment_history(uuid, uuid) from public, anon;
grant execute on function public.get_payment_history(uuid, uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- record_payment: owner, admin or front desk. The amount must be exactly what is owed now
-- (the database works it out; the client's figure is only checked, so a stale screen can't
-- record the wrong amount). The reservation or membership row is locked: two desks can't both
-- record the same payment.
------------------------------------------------------------------------------------------------
create function public.record_payment(
  p_amount numeric,
  p_method public.payment_method,
  p_booking_id uuid default null,
  p_membership_id uuid default null,
  p_reference text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_root uuid;
  v_user uuid;
  v_currency text;
  v_due numeric(12, 2);
  v_paid numeric(12, 2);
  v_refunded numeric(12, 2);
  v_owed numeric(12, 2);
  v_ref text := nullif(btrim(p_reference), '');
  v_id uuid;
begin
  if num_nonnulls(p_booking_id, p_membership_id) <> 1 then
    raise exception 'Choose one booking or one membership.' using errcode = '22023', hint = 'bad_subject';
  end if;
  if p_booking_id is not null then
    select b.org_id, g.payment_group_id into v_org, v_root
    from public.bookings b join public.booking_groups g on g.id = b.booking_group_id
    where b.id = p_booking_id;
  else
    select m.org_id into v_org from public.memberships m where m.id = p_membership_id;
  end if;
  if v_org is null
     or not public.has_org_role(v_org, array['owner', 'admin', 'staff']::public.org_role[]) then
    raise exception 'Only the club''s staff can record payments.' using errcode = '42501';
  end if;
  if not public.org_is_active(v_org) then
    raise exception 'This club is not active.' using errcode = '42501';
  end if;
  if char_length(v_ref) > 80 then
    raise exception 'Keep the reference to 80 characters.' using errcode = '22023', hint = 'bad_reference';
  end if;

  if v_root is not null then
    select g.user_id, g.currency into v_user, v_currency
    from public.booking_groups g where g.id = v_root for update;
    v_due := private.group_amount_due(v_root);
  else
    select m.user_id, m.currency::text,
           case when m.status = 'cancelled' then 0 else m.price end
      into v_user, v_currency, v_due
    from public.memberships m where m.id = p_membership_id for update;
  end if;
  select n.paid, n.refunded into v_paid, v_refunded from private.net_paid(v_root, p_membership_id) n;
  v_owed := v_due - (v_paid - v_refunded);
  if v_owed <= 0 then
    raise exception 'Nothing is owed.' using errcode = '22023', hint = 'nothing_owed';
  end if;
  if p_amount is distinct from v_owed then
    raise exception 'The amount owed is now %.', v_owed using errcode = '22023', hint = 'amount_changed';
  end if;

  insert into public.payments (org_id, booking_group_id, membership_id, user_id, amount, currency,
                               method, reference, recorded_by)
  values (v_org, v_root, p_membership_id, v_user, v_owed, v_currency, p_method, v_ref, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.record_payment(numeric, public.payment_method, uuid, uuid, text) from public, anon;
grant execute on function public.record_payment(numeric, public.payment_method, uuid, uuid, text) to authenticated;

------------------------------------------------------------------------------------------------
-- record_refund: owner or admin. At most what is left of that payment; a reason is required.
-- The payment row is locked so two refunds can't together exceed it.
------------------------------------------------------------------------------------------------
create function public.record_refund(p_payment_id uuid, p_amount numeric, p_reason text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_left numeric(12, 2);
  v_reason text := nullif(btrim(p_reason), '');
  v_id uuid;
begin
  select * into v_payment from public.payments where id = p_payment_id for update;
  if v_payment.id is null
     or not public.has_org_role(v_payment.org_id, array['owner', 'admin']::public.org_role[]) then
    raise exception 'Only the club''s owner or admins can record refunds.' using errcode = '42501';
  end if;
  if not public.org_is_active(v_payment.org_id) then
    raise exception 'This club is not active.' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) > 200 then
    raise exception 'Give a reason of up to 200 characters.' using errcode = '22023', hint = 'bad_reason';
  end if;
  v_left := v_payment.amount
    - coalesce((select sum(r.amount) from public.refunds r where r.payment_id = p_payment_id), 0);
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) or p_amount > v_left then
    raise exception 'A refund can be up to %.', v_left using errcode = '22023', hint = 'too_much';
  end if;
  insert into public.refunds (org_id, payment_id, amount, currency, reason, recorded_by)
  values (v_payment.org_id, p_payment_id, p_amount, v_payment.currency, v_reason, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.record_refund(uuid, numeric, text) from public, anon;
grant execute on function public.record_refund(uuid, numeric, text) to authenticated;

------------------------------------------------------------------------------------------------
-- staff_move_booking: unchanged, plus the new group joins the old reservation's payment.
------------------------------------------------------------------------------------------------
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
  v_payment_group uuid;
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
  select g.guest_name, g.payment_group_id into v_guest, v_payment_group
  from public.booking_groups g where g.id = v_booking.booking_group_id;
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
  update public.booking_groups set payment_group_id = v_payment_group where id = v_group;
  if v_booking.user_id is not null then
    select b.id into v_new_booking from public.bookings b where b.booking_group_id = v_group limit 1;
    insert into public.notifications (org_id, user_id, kind, booking_id)
    values (v_booking.org_id, v_booking.user_id, 'booking_moved', v_new_booking);
  end if;
  return v_group;
end;
$$;
