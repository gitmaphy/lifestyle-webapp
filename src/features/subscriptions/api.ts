import type { Database } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'
import type { CompanyStatus } from '@/features/companies/api'

export type BillingCycle = Database['public']['Enums']['billing_cycle']
export type PlatformPaymentMethod = Database['public']['Enums']['platform_payment_method']

export const BILLING_CYCLES: readonly BillingCycle[] = ['monthly', 'quarterly', 'annual']
export const PAYMENT_METHODS: readonly PlatformPaymentMethod[] = [
  'bank_transfer',
  'cash',
  'e_wallet',
  'card',
  'other',
]

export type PlatformPlan = {
  id: string
  name: string
  description: string | null
  price: number
  currency: string
  billingCycle: BillingCycle
  active: boolean
}

export type PlanInput = Omit<PlatformPlan, 'id'> & { id: string | null }

export type BillingRow = {
  orgId: string
  slug: string
  name: string
  status: CompanyStatus
  planId: string | null
  planName: string | null
  price: number | null
  currency: string | null
  billingCycle: BillingCycle | null
  /** yyyy-MM-dd */
  paidUntil: string | null
  /** Days from the club's today to paid until; negative when overdue. */
  daysLeft: number | null
  lastPaidOn: string | null
}

export type BillingSettings = { autoSuspend: boolean; graceDays: number }

export type PlatformPayment = {
  id: string
  planName: string
  amount: number
  currency: string
  method: PlatformPaymentMethod
  reference: string | null
  paidOn: string
  periodFrom: string
  periodTo: string
}

export type MySubscription = {
  planName: string | null
  paidUntil: string | null
  daysLeft: number | null
}

/** Nullable text the generated types mark non-null. */
function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}
function num(value: unknown): number | null {
  return typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : null
}

export async function listPlans(): Promise<PlatformPlan[]> {
  const { data, error } = await getSupabase()
    .from('platform_plans')
    .select('id, name, description, price, currency, billing_cycle, active')
    .order('active', { ascending: false })
    .order('price')
  if (error) throw error
  return data.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    currency: p.currency,
    billingCycle: p.billing_cycle,
    active: p.active,
  }))
}

export async function upsertPlan(input: PlanInput): Promise<string> {
  const { data, error } = await getSupabase().rpc('admin_upsert_platform_plan', {
    ...(input.id ? { p_id: input.id } : {}),
    p_name: input.name,
    p_description: input.description ?? '',
    p_price: input.price,
    p_currency: input.currency,
    p_billing_cycle: input.billingCycle,
    p_active: input.active,
  })
  if (error) throw error
  return data
}

export async function setCompanyPlan(orgId: string, planId: string | null): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_company_plan', {
    p_org_id: orgId,
    ...(planId ? { p_plan_id: planId } : {}),
  })
  if (error) throw error
}

export type PaymentInput = {
  orgId: string
  method: PlatformPaymentMethod
  reference: string
  paidOn: string
}

/** Returns the new paid-until date. The amount comes from the plan in the database. */
export async function recordPayment(input: PaymentInput): Promise<string> {
  const { data, error } = await getSupabase().rpc('admin_record_platform_payment', {
    p_org_id: input.orgId,
    p_method: input.method,
    p_reference: input.reference,
    p_paid_on: input.paidOn,
  })
  if (error) throw error
  return data
}

export async function getBillingOverview(): Promise<BillingRow[]> {
  const { data, error } = await getSupabase().rpc('admin_billing_overview')
  if (error) throw error
  return data.map((r) => ({
    orgId: r.org_id,
    slug: r.slug,
    name: r.name,
    status: r.status,
    planId: text(r.plan_id),
    planName: text(r.plan_name),
    price: num(r.price),
    currency: text(r.currency),
    billingCycle: (text(r.billing_cycle) as BillingCycle | null) ?? null,
    paidUntil: text(r.paid_until),
    daysLeft: num(r.days_left),
    lastPaidOn: text(r.last_paid_on),
  }))
}

export async function getBillingSettings(): Promise<BillingSettings> {
  const { data, error } = await getSupabase()
    .from('platform_billing_settings')
    .select('auto_suspend, grace_days')
    .single()
  if (error) throw error
  return { autoSuspend: data.auto_suspend, graceDays: data.grace_days }
}

export async function saveBillingSettings(input: BillingSettings): Promise<void> {
  const { error } = await getSupabase().rpc('admin_save_billing_settings', {
    p_auto_suspend: input.autoSuspend,
    p_grace_days: input.graceDays,
  })
  if (error) throw error
}

export async function listPayments(orgId: string): Promise<PlatformPayment[]> {
  const { data, error } = await getSupabase()
    .from('platform_payments')
    .select(
      'id, amount, currency, method, reference, paid_on, period_from, period_to, platform_plans(name)',
    )
    .eq('org_id', orgId)
    .order('period_from', { ascending: false })
    .limit(50)
  if (error) throw error
  return data.map((p) => ({
    id: p.id,
    planName: p.platform_plans.name,
    amount: p.amount,
    currency: p.currency,
    method: p.method,
    reference: p.reference,
    paidOn: p.paid_on,
    periodFrom: p.period_from,
    periodTo: p.period_to,
  }))
}

export async function getMySubscription(orgId: string): Promise<MySubscription | null> {
  const { data, error } = await getSupabase().rpc('get_my_subscription', { p_org_id: orgId })
  if (error) throw error
  const row = data.at(0)
  if (!row) return null
  return {
    planName: text(row.plan_name),
    paidUntil: text(row.paid_until),
    daysLeft: num(row.days_left),
  }
}

/** Plain-language message for a failed billing action; never shows raw database text. */
export function billingErrorMessage(error: unknown, fallback: string): string {
  const message =
    typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : ''
  const known = [
    'Choose a plan for this company first.',
    'A plan with this name already exists.',
    'The payment date must be within the last year and not in the future.',
    'Choose an active plan.',
  ]
  return known.find((k) => message.includes(k)) ?? fallback
}
