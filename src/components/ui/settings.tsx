import { Check, Copy } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from './button'

/*
 * Supabase Studio settings pattern (CLAUDE.md §6.8): grouped secondary nav, centred 768px
 * column, sections of bordered panels whose rows put label + help left and the control right.
 */

export type SettingsNavGroup = {
  label: string
  links: { to: string; label: string; external?: boolean }[]
}

export function SettingsLayout({
  title,
  groups,
  children,
}: {
  title: string
  groups: SettingsNavGroup[]
  children: ReactNode
}) {
  return (
    <div className="flex flex-col lg:flex-row">
      <nav
        aria-label={`${title} sections`}
        className="border-b border-border bg-surface px-4 py-4 lg:min-h-full lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0"
      >
        <p className="mb-3 px-2 text-sm font-semibold">{title}</p>
        <div className="flex gap-6 overflow-x-auto lg:flex-col lg:gap-5 lg:overflow-visible">
          {groups.map((group) => (
            <div key={group.label} className="shrink-0">
              <p className="mb-1 px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {group.label}
              </p>
              <ul className="flex gap-1 lg:flex-col">
                {group.links.map((link) => (
                  <li key={link.to}>
                    {link.external ? (
                      <a
                        href={link.to}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-9 items-center rounded-control px-2 text-sm text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                      >
                        {link.label} <span aria-hidden="true">&nbsp;↗</span>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <NavLink
                        to={link.to}
                        end
                        className={({ isActive }) =>
                          cn(
                            'flex min-h-9 items-center rounded-control px-2 text-sm whitespace-nowrap',
                            isActive
                              ? 'bg-surface-muted font-medium text-foreground'
                              : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground',
                          )
                        }
                      >
                        {link.label}
                      </NavLink>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Centred content column with the page title (h1) and a one-line subtitle. */
export function SettingsPage({
  title,
  subtitle,
  children,
  headingLevel = 1,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  /** 1 for a page; 2 when embedded below another page title (one h1 per page). */
  headingLevel?: 1 | 2
}) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 pt-6 pb-16 sm:px-6 sm:pt-12">
      <header>
        <Heading
          {...(headingLevel === 1 ? { 'data-route-focus': true, tabIndex: -1 } : {})}
          className="text-2xl font-semibold"
        >
          {title}
        </Heading>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </header>
      {children}
    </div>
  )
}

export function SettingsSection({
  title,
  description,
  children,
  tone = 'default',
}: {
  title: string
  description?: string
  children: ReactNode
  tone?: 'default' | 'danger'
}) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div>
        <h2
          id={headingId}
          className={cn('text-lg font-semibold', tone === 'danger' && 'text-danger')}
        >
          {title}
        </h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}

/** Bordered panel; rows are separated by dividers. */
export function Panel({
  children,
  tone = 'default',
  as = 'div',
  onSubmit,
}: {
  children: ReactNode
  tone?: 'default' | 'danger'
  as?: 'div' | 'form'
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void
}) {
  const className = cn(
    'divide-y divide-border overflow-hidden rounded-panel border bg-surface',
    tone === 'danger' ? 'border-danger/50' : 'border-border',
  )
  if (as === 'form') {
    return (
      <form noValidate onSubmit={onSubmit} className={className}>
        {children}
      </form>
    )
  }
  return <div className={className}>{children}</div>
}

/**
 * Label + help on the left, control on the right (~45/55); stacks on phones.
 * Pass `controlId` so the label points at the control and help text describes it.
 */
export function PanelRow({
  label,
  help,
  controlId,
  children,
}: {
  label: string
  help?: string
  controlId?: string
  children: ReactNode
}) {
  return (
    <div className="grid gap-3 px-4 py-4 sm:grid-cols-[45fr_55fr] sm:gap-6 sm:px-6">
      <div>
        {controlId ? (
          <label htmlFor={controlId} className="text-sm font-medium">
            {label}
          </label>
        ) : (
          <p className="text-sm font-medium">{label}</p>
        )}
        {help ? (
          <p
            id={controlId ? `${controlId}-help` : undefined}
            className="text-sm text-muted-foreground"
          >
            {help}
          </p>
        ) : null}
      </div>
      <div className="flex min-w-0 items-start">{children}</div>
    </div>
  )
}

/** Read-only value with a Copy button inside the field. */
export function CopyField({ id, value, label }: { id: string; value: string; label: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => {
      setCopied(false)
    }, 1500)
    return () => {
      window.clearTimeout(timer)
    }
  }, [copied])

  const copy = async () => {
    try {
      // Clipboard is missing in insecure contexts (plain http on a LAN address).
      if (!window.isSecureContext) throw new Error('no clipboard')
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success(`${label} copied`)
    } catch {
      toast.error('Couldn’t copy. Select the text and copy it instead.')
    }
  }

  return (
    <div className="flex w-full items-center rounded-control border border-border-strong bg-surface-muted">
      <input
        id={id}
        readOnly
        value={value}
        aria-describedby={`${id}-help`}
        className="min-h-11 min-w-0 flex-1 bg-transparent px-3 font-mono text-sm"
      />
      <Button
        variant="ghost"
        size="sm"
        className="mr-1"
        aria-label={`Copy ${label}`}
        onClick={() => void copy()}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        Copy
      </Button>
    </div>
  )
}

/**
 * Panel footer with Save (disabled until dirty, spinner text while saving) and Cancel when dirty.
 * The surrounding Panel should be `as="form"` with its own React Hook Form instance.
 */
export function PanelFooter({
  dirty,
  saving,
  onCancel,
}: {
  dirty: boolean
  saving: boolean
  onCancel: () => void
}) {
  return (
    <div className="flex justify-end gap-2 bg-surface-muted/50 px-4 py-3 sm:px-6">
      {dirty ? (
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      ) : null}
      <Button type="submit" size="sm" disabled={!dirty || saving}>
        {saving ? 'Saving…' : 'Save changes'}
      </Button>
    </div>
  )
}

/** Last section of a settings page: destructive actions in a danger-tinted panel. */
export function DangerZone({ children }: { children: ReactNode }) {
  return (
    <SettingsSection title="Danger zone" tone="danger">
      <Panel tone="danger">{children}</Panel>
    </SettingsSection>
  )
}
