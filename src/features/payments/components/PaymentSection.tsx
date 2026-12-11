import { useId, useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { formatMoney } from '@/lib/money'
import {
  amountOwed,
  PAYMENT_METHODS,
  type PaymentEntry,
  type PaymentMethod,
  type PaymentSubject,
} from '../api'
import { methodLabel, paymentStatusText } from '../format'
import { usePaymentHistory, usePaymentStates, type PaymentRequest } from '../hooks'
import { useCanRecordPayments, useCanRefund } from '../permissions'

/** A positive amount in whole centavos, typed as digits and an optional point. */
function isMoney(text: string): boolean {
  const value = Number(text)
  return (
    /^[0-9.]+$/.test(text) &&
    Number.isFinite(value) &&
    value > 0 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 1e-6
  )
}

function isPaymentMethod(value: string): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value)
}

function RefundForm({
  entry,
  suggested,
  onReview,
  onCancel,
}: {
  entry: PaymentEntry
  suggested: number
  onReview: (amount: number, reason: string) => void
  onCancel: () => void
}) {
  const max = entry.refundable ?? 0
  const [amount, setAmount] = useState(String(Math.min(suggested > 0 ? suggested : max, max)))
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({})

  function review() {
    const next: { amount?: string; reason?: string } = {}
    const value = Number(amount)
    if (!isMoney(amount.trim())) next.amount = 'Enter an amount, like 250 or 250.50.'
    else if (value > max) next.amount = `A refund can be up to ${formatMoney(max, entry.currency)}.`
    if (!reason.trim()) next.reason = 'Give a reason for the refund.'
    else if (reason.trim().length > 200) next.reason = 'Keep the reason to 200 characters.'
    setErrors(next)
    if (next.amount || next.reason) return
    onReview(value, reason)
  }

  return (
    <div className="flex flex-col gap-3 rounded-control bg-surface-muted p-3">
      <FormField
        label="Refund amount"
        inputMode="decimal"
        hint={`Up to ${formatMoney(max, entry.currency)} of this payment.`}
        value={amount}
        error={errors.amount}
        onChange={(e) => {
          setAmount(e.target.value)
        }}
      />
      <FormField
        label="Reason"
        maxLength={200}
        value={reason}
        error={errors.reason}
        onChange={(e) => {
          setReason(e.target.value)
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={review}>
          Review refund
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/**
 * Payment for one booking's reservation or one membership: status, history, and (for staff)
 * recording a payment of the full amount owed or (owner/admin) a refund. Every money action goes
 * to `onRequest`, which asks for confirmation outside the side panel.
 */
export function PaymentSection({
  orgId,
  timeZone,
  subject,
  what,
  onRequest,
}: {
  orgId: string
  timeZone: string
  subject: PaymentSubject
  what: string
  onRequest: (request: PaymentRequest) => void
}) {
  const ids =
    subject.kind === 'booking' ? { bookingIds: [subject.id] } : { membershipIds: [subject.id] }
  const states = usePaymentStates(orgId, ids)
  const history = usePaymentHistory(orgId, subject)
  const canRecord = useCanRecordPayments()
  const canRefund = useCanRefund()
  const [method, setMethod] = useState('')
  const [reference, setReference] = useState('')
  const [methodError, setMethodError] = useState<string | null>(null)
  const [refunding, setRefunding] = useState<string | null>(null)
  const base = useId().replace(/:/g, '')

  const status = states.data?.get(subject.id)
  const owed = status ? amountOwed(status) : 0
  const when = (d: Date) => formatInTimeZone(d, timeZone, 'MMM d, h:mm a')

  return (
    <section aria-labelledby={`${base}-heading`} className="flex flex-col gap-3">
      <h3 id={`${base}-heading`} className="font-semibold">
        Payment
      </h3>
      {states.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : states.isError ? (
        <p role="alert" className="text-sm text-danger">
          We couldn’t load the payment. Please try again.
        </p>
      ) : status ? (
        <p className="text-sm font-medium">{paymentStatusText(status)}</p>
      ) : null}

      {history.data && history.data.length > 0 ? (
        <ul aria-label="Payments and refunds" className="flex flex-col gap-2 text-sm">
          {history.data.map((e) => (
            <li key={e.id} className="flex flex-col gap-2 rounded-control border border-border p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">
                  {e.kind === 'refund' ? 'Refund ' : 'Payment '}
                  {formatMoney(e.amount, e.currency)}
                </span>
                <span className="text-xs text-muted-foreground">{when(e.createdAt)}</span>
              </div>
              <p className="text-muted-foreground">
                {e.kind === 'payment' && e.method ? methodLabel(e.method) : null}
                {e.reference ? ` · Ref ${e.reference}` : null}
                {e.reason ?? null} · by {e.recordedBy}
              </p>
              {canRefund && e.kind === 'payment' && (e.refundable ?? 0) > 0 ? (
                refunding === e.id ? (
                  <RefundForm
                    entry={e}
                    suggested={status && owed < 0 ? -owed : 0}
                    onCancel={() => {
                      setRefunding(null)
                    }}
                    onReview={(amount, reason) => {
                      onRequest({
                        kind: 'refund',
                        paymentId: e.paymentId,
                        amount,
                        currency: e.currency,
                        reason,
                        what,
                      })
                    }}
                  />
                ) : (
                  <div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRefunding(e.id)
                      }}
                    >
                      Refund…
                    </Button>
                  </div>
                )
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {canRecord && status && owed > 0 ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${base}-method`} className="text-sm font-medium">
              How they paid
            </label>
            <select
              id={`${base}-method`}
              value={method}
              aria-invalid={methodError ? true : undefined}
              aria-describedby={methodError ? `${base}-method-error` : undefined}
              onChange={(e) => {
                setMethod(e.target.value)
                setMethodError(null)
              }}
              className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
            >
              <option value="">Choose how they paid</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {methodLabel(m)}
                </option>
              ))}
            </select>
            {methodError ? (
              <p id={`${base}-method-error`} className="text-sm text-danger">
                {methodError}
              </p>
            ) : null}
          </div>
          <FormField
            label="Reference (optional)"
            hint="Receipt, GCash or bank transfer number."
            maxLength={80}
            value={reference}
            onChange={(e) => {
              setReference(e.target.value)
            }}
          />
          <div>
            <Button
              onClick={() => {
                if (!isPaymentMethod(method)) {
                  setMethodError('Choose how they paid.')
                  return
                }
                onRequest({
                  kind: 'payment',
                  subject,
                  amount: owed,
                  currency: status.currency,
                  method,
                  reference,
                  what,
                })
              }}
            >
              Record {formatMoney(owed, status.currency)} payment
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
