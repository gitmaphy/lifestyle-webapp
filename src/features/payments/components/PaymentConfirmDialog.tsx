import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { formatMoney } from '@/lib/money'
import { describePaymentError } from '../api'
import { methodLabel } from '../format'
import { useRecordMoney, type PaymentRequest } from '../hooks'

/**
 * Confirmation for every money action. Lives outside the side panel (the panel hides while it
 * is open, like the other confirmations in the consoles).
 */
export function usePaymentConfirm(orgId: string): {
  open: boolean
  ask: (request: PaymentRequest) => void
  dialog: ReactNode
} {
  const [request, setRequest] = useState<PaymentRequest | null>(null)
  const record = useRecordMoney(orgId)

  const money = request ? formatMoney(request.amount, request.currency) : ''
  const dialog = (
    <ConfirmDialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) setRequest(null)
      }}
      title={request?.kind === 'refund' ? `Refund ${money}?` : `Record a ${money} payment?`}
      description={
        request === null ? null : request.kind === 'payment' ? (
          <p>
            {methodLabel(request.method)}
            {request.reference.trim() ? `, ref ${request.reference.trim()}` : ''}, for{' '}
            {request.what}. Payments can’t be edited or deleted; a mistake is corrected with a
            refund.
          </p>
        ) : (
          <p>
            For {request.what}. Reason: {request.reason.trim()}. Refunds can’t be edited or deleted.
            Give the money back to the customer when you record it.
          </p>
        )
      }
      confirmLabel={request?.kind === 'refund' ? 'Record refund' : 'Record payment'}
      cancelLabel="Go back"
      pendingLabel="Recording…"
      tone={request?.kind === 'refund' ? 'danger' : 'default'}
      pending={record.isPending}
      error={record.isError ? describePaymentError(record.error) : null}
      onConfirm={() => {
        if (!request || record.isPending) return
        record.mutate(request, {
          onSuccess: () => {
            toast.success(request.kind === 'refund' ? 'Refund recorded' : 'Payment recorded')
            setRequest(null)
          },
        })
      }}
    />
  )
  return {
    open: request !== null,
    ask: (r) => {
      record.reset()
      setRequest(r)
    },
    dialog,
  }
}
