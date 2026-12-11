------------------------------------------------------------------------------------------------
-- Session 027: platform subscriptions (what each company pays to use the platform).
-- Decided with Bryan 2026-12-11 (ADR-030):
--   * the super admin creates plans (price, currency, billing cycle) and picks one per company;
--   * the super admin records each payment by hand; the amount is the plan price taken from the
--     database, and each payment moves paid_until forward one billing cycle; payments are
--     immutable;
--   * owners and admins get an in-app reminder 7 days before, 1 day before, on the due day and
--     the day after; their console shows a banner from 7 days before;
--   * overdue companies are listed for a one-click suspend; automatic suspension after a grace
--     period is a super-admin switch, off by default (grace 7 days). Suspension never deletes.
------------------------------------------------------------------------------------------------

create type public.billing_cycle as enum ('monthly', 'quarterly', 'annual');
create type public.platform_payment_method as enum ('bank_transfer', 'cash', 'e_wallet', 'card', 'other');

------------------------------------------------------------------------------------------------
-- Plans (platform-global: no org_id, see schema.md)
------------------------------------------------------------------------------------------------
create table public.platform_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text check (description is null or char_length(description) <= 200),
  price numeric(12, 2) not null check (price >= 0 and price <= 9999999),
  currency char(3) not null default 'PHP' check (currency ~ '^[A-Z]{3}$'),
  billing_cycle public.billing_cycle not null default 'monthly',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index platform_plans_name_key on public.platform_plans (lower(btrim(name)));
create trigger platform_plans_set_updated_at before update on public.platform_plans
  for each row execute function public.set_updated_at();
create trigger platform_plans_audit after insert or update or delete on public.platform_plans
  for each row execute function private.audit_row_change('id', '');

alter table public.platform_plans enable row level security;
create policy platform_plans_select on public.platform_plans
  for select to authenticated using (public.is_super_admin());
revoke all on public.platform_plans from public, anon, authenticated;
grant select on public.platform_plans to authenticated;

alter table public.organizations
  add column platform_plan_id uuid references public.platform_plans (id) on delete restrict;
create index organizations_platform_plan on public.organizations (platform_plan_id)
  where platform_plan_id is not null;

------------------------------------------------------------------------------------------------
-- Billing settings (one row)
------------------------------------------------------------------------------------------------
create table public.platform_billing_settings (
  id boolean primary key default true check (id),
  auto_suspend boolean not null default false,
  grace_days integer not null default 7 check (grace_days between 0 and 90),
  updated_at timestamptz not null default now()
);
insert into public.platform_billing_settings (id) values (true);
create trigger platform_billing_settings_set_updated_at before update on public.platform_billing_settings
  for each row execute function public.set_updated_at();
create trigger platform_billing_settings_audit after update on public.platform_billing_settings
  for each row execute function private.audit_row_change('id', '');

alter table public.platform_billing_settings enable row level security;
create policy platform_billing_settings_select on public.platform_billing_settings
  for select to authenticated using (public.is_super_admin());
revoke all on public.platform_billing_settings from public, anon, authenticated;
grant select on public.platform_billing_settings to authenticated;

------------------------------------------------------------------------------------------------
-- Payments (immutable; a mistake is fixed by the super admin setting paid_until in Edit and
-- the audit log keeps both). Like club payments, they go only if the company itself is deleted,
-- which only the database owner can do (the app archives instead).
------------------------------------------------------------------------------------------------
create table public.platform_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plan_id uuid not null references public.platform_plans (id) on delete restrict,
  amount numeric(12, 2) not null check (amount >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  method public.platform_payment_method not null,
  reference text check (reference is null or char_length(reference) <= 80),
  paid_on date not null,
  period_from date not null,
  period_to date not null,
  recorded_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint platform_payments_period check (period_to >= period_from)
);
create index platform_payments_org on public.platform_payments (org_id, created_at desc);
create trigger platform_payments_immutable before update or delete on public.platform_payments
  for each row execute function private.money_rows_are_immutable();
create trigger platform_payments_audit after insert on public.platform_payments
  for each row execute function private.audit_row_change('id', '');

alter table public.platform_payments enable row level security;
create policy platform_payments_select on public.platform_payments
  for select to authenticated
  using (
    public.is_super_admin()
    or public.has_org_role(org_id, array['owner', 'admin']::public.org_role[])
  );
revoke all on public.platform_payments from public, anon, authenticated;
grant select on public.platform_payments to authenticated;

------------------------------------------------------------------------------------------------
-- Helpers
------------------------------------------------------------------------------------------------
create function private.cycle_interval(p_cycle public.billing_cycle)
returns interval
language sql
immutable
set search_path = ''
as $$
  select case p_cycle
    when 'monthly' then interval '1 month'
    when 'quarterly' then interval '3 months'
    when 'annual' then interval '1 year'
  end;
$$;
revoke all on function private.cycle_interval(public.billing_cycle) from public, anon, authenticated;

create function private.org_today(p_org_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone o.timezone)::date from public.organizations o where o.id = p_org_id;
$$;
revoke all on function private.org_today(uuid) from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- Super admin RPCs
------------------------------------------------------------------------------------------------
create function public.admin_upsert_platform_plan(
  p_name text,
  p_description text,
  p_price numeric,
  p_currency text,
  p_billing_cycle public.billing_cycle,
  p_active boolean,
  p_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform private.require_super_admin();
  if p_name is null or char_length(btrim(p_name)) not between 1 and 60 then
    raise exception 'Give the plan a name of up to 60 characters.' using errcode = '22023';
  end if;
  if p_price is null or p_price < 0 or p_price > 9999999 or p_price <> round(p_price, 2) then
    raise exception 'Enter a price of 0 or more with at most 2 decimals.' using errcode = '22023';
  end if;
  if p_currency is null or p_currency !~ '^[A-Z]{3}$' then
    raise exception 'Use a 3-letter currency code.' using errcode = '22023';
  end if;
  if p_billing_cycle is null then
    raise exception 'Choose how often the plan is billed.' using errcode = '22023';
  end if;
  begin
    if p_id is null then
      insert into public.platform_plans (name, description, price, currency, billing_cycle, active)
      values (btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), p_price, p_currency,
              p_billing_cycle, coalesce(p_active, true))
      returning id into v_id;
    else
      update public.platform_plans
      set name = btrim(p_name),
          description = nullif(btrim(coalesce(p_description, '')), ''),
          price = p_price,
          currency = p_currency,
          billing_cycle = p_billing_cycle,
          active = coalesce(p_active, true)
      where id = p_id
      returning id into v_id;
      if v_id is null then
        raise exception 'Unknown plan.' using errcode = 'P0002';
      end if;
    end if;
  exception when unique_violation then
    raise exception 'A plan with this name already exists.' using errcode = '23505';
  end;
  return v_id;
end;
$$;

create function public.admin_set_company_plan(p_org_id uuid, p_plan_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  if p_plan_id is not null
     and not exists (select 1 from public.platform_plans p where p.id = p_plan_id and p.active) then
    raise exception 'Choose an active plan.' using errcode = '22023';
  end if;
  update public.organizations set platform_plan_id = p_plan_id where id = p_org_id;
  if not found then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;
end;
$$;

-- Records a payment for the company's current plan. The amount and currency come from the plan;
-- the paid period starts the day after paid_until (or on the payment day when never paid) and
-- lasts one billing cycle. The company row is locked so two payments never cover the same days.
create function public.admin_record_platform_payment(
  p_org_id uuid,
  p_method public.platform_payment_method,
  p_reference text,
  p_paid_on date
)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizations%rowtype;
  v_plan public.platform_plans%rowtype;
  v_today date;
  v_from date;
  v_to date;
begin
  perform private.require_super_admin();
  select * into v_org from public.organizations where id = p_org_id for update;
  if not found then
    raise exception 'Unknown company.' using errcode = 'P0002';
  end if;
  select * into v_plan from public.platform_plans where id = v_org.platform_plan_id;
  if not found then
    raise exception 'Choose a plan for this company first.' using errcode = '22023';
  end if;
  if p_method is null then
    raise exception 'Choose how the company paid.' using errcode = '22023';
  end if;
  if p_reference is not null and char_length(p_reference) > 80 then
    raise exception 'Keep the reference to 80 characters.' using errcode = '22023';
  end if;
  v_today := (now() at time zone v_org.timezone)::date;
  if p_paid_on is null or p_paid_on > v_today or p_paid_on < v_today - 366 then
    raise exception 'The payment date must be within the last year and not in the future.'
      using errcode = '22023';
  end if;

  v_from := coalesce(v_org.paid_until + 1, p_paid_on);
  v_to := (v_from + private.cycle_interval(v_plan.billing_cycle))::date - 1;

  insert into public.platform_payments
    (org_id, plan_id, amount, currency, method, reference, paid_on, period_from, period_to, recorded_by)
  values
    (p_org_id, v_plan.id, v_plan.price, v_plan.currency, p_method,
     nullif(btrim(coalesce(p_reference, '')), ''), p_paid_on, v_from, v_to, auth.uid());
  update public.organizations set paid_until = v_to where id = p_org_id;
  return v_to;
end;
$$;

create function public.admin_save_billing_settings(p_auto_suspend boolean, p_grace_days integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  if p_auto_suspend is null or p_grace_days is null or p_grace_days not between 0 and 90 then
    raise exception 'Grace period must be 0 to 90 days.' using errcode = '22023';
  end if;
  update public.platform_billing_settings
  set auto_suspend = p_auto_suspend, grace_days = p_grace_days
  where id;
end;
$$;

-- One row per company that isn't archived: plan, paid until, days left in the club's own day.
create function public.admin_billing_overview()
returns table (
  org_id uuid,
  slug text,
  name text,
  status public.org_status,
  plan_id uuid,
  plan_name text,
  price numeric,
  currency char(3),
  billing_cycle public.billing_cycle,
  paid_until date,
  days_left integer,
  last_paid_on date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  return query
  select o.id, o.slug, o.name, o.status, p.id, p.name, p.price, p.currency, p.billing_cycle,
         o.paid_until,
         case when o.paid_until is null then null
              else o.paid_until - (now() at time zone o.timezone)::date end,
         (select max(pp.paid_on) from public.platform_payments pp where pp.org_id = o.id)
  from public.organizations o
  left join public.platform_plans p on p.id = o.platform_plan_id
  where o.status <> 'archived'
  order by o.paid_until nulls last, o.name;
end;
$$;

------------------------------------------------------------------------------------------------
-- Owner / admin: their own company's subscription (for the console banner and Settings)
------------------------------------------------------------------------------------------------
create function public.get_my_subscription(p_org_id uuid)
returns table (
  plan_name text,
  price numeric,
  currency char(3),
  billing_cycle public.billing_cycle,
  paid_until date,
  days_left integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.name, p.price, p.currency, p.billing_cycle, o.paid_until,
         case when o.paid_until is null then null
              else o.paid_until - (now() at time zone o.timezone)::date end
  from public.organizations o
  left join public.platform_plans p on p.id = o.platform_plan_id
  where o.id = p_org_id
    and public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[]);
$$;

revoke all on function public.admin_upsert_platform_plan(text, text, numeric, text, public.billing_cycle, boolean, uuid) from public, anon;
revoke all on function public.admin_set_company_plan(uuid, uuid) from public, anon;
revoke all on function public.admin_record_platform_payment(uuid, public.platform_payment_method, text, date) from public, anon;
revoke all on function public.admin_save_billing_settings(boolean, integer) from public, anon;
revoke all on function public.admin_billing_overview() from public, anon;
revoke all on function public.get_my_subscription(uuid) from public, anon;
grant execute on function public.admin_upsert_platform_plan(text, text, numeric, text, public.billing_cycle, boolean, uuid) to authenticated;
grant execute on function public.admin_set_company_plan(uuid, uuid) to authenticated;
grant execute on function public.admin_record_platform_payment(uuid, public.platform_payment_method, text, date) to authenticated;
grant execute on function public.admin_save_billing_settings(boolean, integer) to authenticated;
grant execute on function public.admin_billing_overview() to authenticated;
grant execute on function public.get_my_subscription(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Reminders and automatic suspension (daily job)
------------------------------------------------------------------------------------------------
alter type public.notification_kind add value 'subscription_due';

alter table public.notifications
  add column due_on date,
  add column days_left smallint,
  drop constraint notifications_has_subject,
  add constraint notifications_has_subject
    check (booking_group_id is not null or booking_id is not null or membership_id is not null
           or club_session_id is not null or due_on is not null);
-- One reminder per person per company per due date and step, even if the job runs twice.
create unique index notifications_one_subscription_reminder
  on public.notifications (user_id, org_id, due_on, days_left) where due_on is not null;

create function private.platform_billing_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.platform_billing_settings%rowtype;
begin
  select * into v_settings from public.platform_billing_settings where id;

  insert into public.notifications (org_id, user_id, kind, due_on, days_left)
  select o.id, m.user_id, 'subscription_due', o.paid_until,
         (o.paid_until - (now() at time zone o.timezone)::date)::smallint
  from public.organizations o
  join public.org_members m
    on m.org_id = o.id and m.status = 'active' and m.role in ('owner', 'admin')
  where o.status = 'active'
    and o.platform_plan_id is not null
    and o.paid_until is not null
    and o.paid_until - (now() at time zone o.timezone)::date in (7, 1, 0, -1)
  on conflict do nothing;

  if v_settings.auto_suspend then
    update public.organizations o
    set status = 'suspended'
    where o.status = 'active'
      and o.platform_plan_id is not null
      and o.paid_until is not null
      and (now() at time zone o.timezone)::date > o.paid_until + v_settings.grace_days;
  end if;
end;
$$;
revoke all on function private.platform_billing_tick() from public, anon, authenticated;

-- 01:00 UTC = 09:00 Asia/Manila.
select cron.schedule('platform-billing-tick', '0 1 * * *', 'select private.platform_billing_tick()');

------------------------------------------------------------------------------------------------
-- Notifications list: add the due date and days left; subscription reminders show only to
-- people who are still owner or admin there.
------------------------------------------------------------------------------------------------
drop function public.get_my_notifications(uuid, integer);
create function public.get_my_notifications(p_org_id uuid default null, p_limit integer default 30)
returns table (
  id uuid,
  org_id uuid,
  kind public.notification_kind,
  created_at timestamptz,
  read_at timestamptz,
  resource_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  slot_count integer,
  by_staff boolean,
  plan_name text,
  ends_on date,
  due_on date,
  days_left integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select n.id, n.org_id, n.kind, n.created_at, n.read_at,
         coalesce(r.name, cs.title), coalesce(lower(b.during), lower(cs.during)),
         coalesce(upper(b.during), upper(cs.during)), coalesce(s.slot_count, 0),
         coalesce(n.kind::text = 'booking_cancelled' and b.cancelled_by is distinct from b.user_id, false),
         p.name, m.ends_on, n.due_on, n.days_left::integer
  from public.notifications n
  left join lateral (
    select count(*)::integer as slot_count,
           (array_agg(x.id order by lower(x.during), x.resource_id))[1] as first_id
    from public.bookings x
    where (n.booking_id is not null and x.id = n.booking_id)
       or (n.booking_id is null and n.booking_group_id is not null and x.booking_group_id = n.booking_group_id)
  ) s on n.membership_id is null and n.club_session_id is null and n.due_on is null
  left join public.bookings b on b.id = s.first_id
  left join public.resources r on r.id = b.resource_id
  left join public.memberships m on m.id = n.membership_id
  left join public.membership_plans p on p.id = m.plan_id
  left join public.club_sessions cs on cs.id = n.club_session_id
  where n.user_id = (select auth.uid())
    and (p_org_id is null or n.org_id = p_org_id)
    and (n.membership_id is not null or b.id is not null or cs.id is not null
         or (n.due_on is not null
             and public.has_org_role(n.org_id, array['owner', 'admin']::public.org_role[])))
  order by n.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;
revoke all on function public.get_my_notifications(uuid, integer) from public, anon;
grant execute on function public.get_my_notifications(uuid, integer) to authenticated;
