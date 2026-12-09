import { useId, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { describeCompanyError, type Company, type CompanyStatus } from '../api'
import { useSetCompanyStatus } from '../hooks'

type Action = {
  target: CompanyStatus
  label: string
  title: (name: string) => string
  description: string
  pendingLabel: string
  done: string
  tone: 'default' | 'danger'
}

const SUSPEND: Action = {
  target: 'suspended',
  label: 'Suspend company',
  title: (name) => `Suspend ${name}?`,
  description:
    'Its members and staff will see “This club is temporarily unavailable” and can’t make changes. Nothing is deleted, and you can reactivate it at any time.',
  pendingLabel: 'Suspending…',
  done: 'Company suspended',
  tone: 'danger',
}
const ARCHIVE: Action = {
  target: 'archived',
  label: 'Archive company',
  title: (name) => `Archive ${name}?`,
  description:
    'It disappears from its users’ apps and club picker. All of its data is kept, and you can restore it later.',
  pendingLabel: 'Archiving…',
  done: 'Company archived',
  tone: 'danger',
}
const REACTIVATE: Action = {
  target: 'active',
  label: 'Reactivate company',
  title: (name) => `Reactivate ${name}?`,
  description: 'Its members and staff get full access again, with everything as it was.',
  pendingLabel: 'Reactivating…',
  done: 'Company reactivated',
  tone: 'default',
}
const RESTORE: Action = { ...REACTIVATE, label: 'Restore company', done: 'Company restored' }

function actionsFor(status: CompanyStatus): Action[] {
  switch (status) {
    case 'active':
      return [SUSPEND, ARCHIVE]
    case 'suspended':
      return [REACTIVATE, ARCHIVE]
    case 'archived':
      return [RESTORE]
  }
}

function statusSummary(status: CompanyStatus): string {
  switch (status) {
    case 'active':
      return 'This company is active.'
    case 'suspended':
      return 'This company is suspended. Its users can’t use the club until you reactivate it.'
    case 'archived':
      return 'This company is archived and hidden from its users.'
  }
}

/** Danger zone for a company (CLAUDE.md §6.8): status changes never delete data (§2.6). */
export function CompanyLifecycle({ company }: { company: Company }) {
  const headingId = useId()
  const setStatus = useSetCompanyStatus()
  const [pending, setPending] = useState<Action | null>(null)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    if (!pending) return
    setError(null)
    try {
      await setStatus.mutateAsync({ id: company.id, status: pending.target })
      toast.success(pending.done)
      setPending(null)
    } catch (e) {
      setError(describeCompanyError(e).message)
    }
  }

  return (
    <section aria-labelledby={headingId} className="mt-8 flex flex-col gap-3">
      <h3 id={headingId} className="text-base font-semibold text-danger">
        Danger zone
      </h3>
      <div className="flex flex-col gap-3 rounded-panel border border-danger/50 p-4">
        <p className="text-sm text-muted-foreground">{statusSummary(company.status)}</p>
        <div className="flex flex-wrap gap-2">
          {/* Keyed by position so the button keeps focus when its action changes after a
              status change (Suspend → Reactivate), instead of focus falling to the page. */}
          {actionsFor(company.status).map((action, index) => (
            <Button
              key={index}
              variant={action.tone === 'danger' ? 'danger' : 'outline'}
              size="sm"
              onClick={() => {
                setError(null)
                setPending(action)
              }}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        title={pending ? pending.title(company.name) : ''}
        description={pending?.description}
        confirmLabel={pending?.label ?? ''}
        pendingLabel={pending?.pendingLabel}
        tone={pending?.tone ?? 'default'}
        pending={setStatus.isPending}
        error={error}
        onConfirm={() => void confirm()}
      />
    </section>
  )
}
