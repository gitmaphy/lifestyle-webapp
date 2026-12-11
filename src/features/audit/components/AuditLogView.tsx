import { addDays, format, parseISO } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { ClipboardList } from 'lucide-react'
import { Fragment, useId, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { clubTimeToDate } from '@/lib/zoned-time'
import type { AuditAction, AuditEntry } from '../api'
import { useAuditLog } from '../hooks'
import { actionLabel, changeRows, ENTITY_LABELS, entityLabel, isKnownEntity } from '../labels'

const ACTIONS: AuditAction[] = ['insert', 'update', 'delete', 'support_view']
const DATE = /^\d{4}-\d{2}-\d{2}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * Audit trail table (CLAUDE.md §6.1). Filters live in the URL as ids and keys only (no names).
 * `orgId` fixes the club (console); without it the super admin can pick a company.
 */
export function AuditLogView({
  timeZone,
  orgId,
  companies,
}: {
  timeZone: string
  orgId?: string
  companies?: { id: string; name: string }[]
}) {
  const id = useId().replace(/:/g, '')
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState<number | null>(null)
  const company =
    orgId ??
    (UUID.test(params.get('company') ?? '') ? (params.get('company') ?? undefined) : undefined)
  const entityParam = params.get('what') ?? ''
  const entity = isKnownEntity(entityParam) ? entityParam : undefined
  const actionParam = params.get('action') ?? ''
  const action = ACTIONS.find((a) => a === actionParam)
  const from = DATE.test(params.get('from') ?? '') ? (params.get('from') ?? '') : ''
  const to = DATE.test(params.get('to') ?? '') ? (params.get('to') ?? '') : ''
  const since = from ? (clubTimeToDate(from, '00:00', timeZone) ?? undefined) : undefined
  const until = to
    ? (clubTimeToDate(format(addDays(parseISO(to), 1), 'yyyy-MM-dd'), '00:00', timeZone) ??
      undefined)
    : undefined
  const log = useAuditLog({ orgId: company, entity, action, since, until })
  const rows = log.data?.pages.flat() ?? []

  function set(key: string, value: string) {
    const p = new URLSearchParams(params)
    if (value) p.set(key, value)
    else p.delete(key)
    setParams(p, { replace: true })
    setOpen(null)
  }

  const select = 'min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm'

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-wrap items-end gap-4">
        <legend className="sr-only">Filter the audit log</legend>
        {companies ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-company`} className="text-sm font-medium">
              Company
            </label>
            <select
              id={`${id}-company`}
              className={select}
              value={company ?? ''}
              onChange={(e) => {
                set('company', e.target.value)
              }}
            >
              <option value="">All companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-what`} className="text-sm font-medium">
            What changed
          </label>
          <select
            id={`${id}-what`}
            className={select}
            value={entity ?? ''}
            onChange={(e) => {
              set('what', e.target.value)
            }}
          >
            <option value="">Everything</option>
            {Object.entries(ENTITY_LABELS)
              .sort((a, b) => a[1].localeCompare(b[1]))
              .map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-action`} className="text-sm font-medium">
            Action
          </label>
          <select
            id={`${id}-action`}
            className={select}
            value={action ?? ''}
            onChange={(e) => {
              set('action', e.target.value)
            }}
          >
            <option value="">Any</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {actionLabel(a)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-from`} className="text-sm font-medium">
            From
          </label>
          <input
            id={`${id}-from`}
            type="date"
            className={select}
            value={from}
            max={to || undefined}
            onChange={(e) => {
              set('from', e.target.value)
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-to`} className="text-sm font-medium">
            To
          </label>
          <input
            id={`${id}-to`}
            type="date"
            className={select}
            value={to}
            min={from || undefined}
            onChange={(e) => {
              set('to', e.target.value)
            }}
          />
        </div>
      </fieldset>

      {log.isPending ? (
        <PageLoading label="Loading the audit log…" />
      ) : log.isError ? (
        <PageError
          message="We couldn’t load the audit log."
          retryLabel="Try again"
          onRetry={() => {
            void log.refetch()
          }}
        />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList />}
            title="Nothing recorded"
            description="No changes match these filters."
          />
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">Audit log, newest first</caption>
            <thead className="bg-surface-muted text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  When
                </th>
                {companies ? (
                  <th scope="col" className="px-4 py-3 font-medium">
                    Company
                  </th>
                ) : null}
                <th scope="col" className="px-4 py-3 font-medium">
                  Who
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  What
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Fields
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => (
                <AuditRow
                  key={entry.id}
                  entry={entry}
                  timeZone={timeZone}
                  showCompany={Boolean(companies)}
                  open={open === entry.id}
                  onToggle={() => {
                    setOpen(open === entry.id ? null : entry.id)
                  }}
                />
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {log.hasNextPage ? (
        <Button
          variant="outline"
          className="w-fit"
          disabled={log.isFetchingNextPage}
          onClick={() => {
            void log.fetchNextPage()
          }}
        >
          {log.isFetchingNextPage ? 'Loading…' : 'Show older'}
        </Button>
      ) : null}
    </div>
  )
}

function AuditRow({
  entry,
  timeZone,
  showCompany,
  open,
  onToggle,
}: {
  entry: AuditEntry
  timeZone: string
  showCompany: boolean
  open: boolean
  onToggle: () => void
}) {
  const detailsId = `audit-${String(entry.id)}`
  const changes = changeRows(entry)
  const what = `${actionLabel(entry.action)}: ${entityLabel(entry.entity)}`
  return (
    <Fragment>
      <tr className="border-t border-border align-top">
        <td className="tabular whitespace-nowrap px-4 py-3">
          {formatInTimeZone(entry.createdAt, timeZone, 'MMM d, yyyy, h:mm a')}
        </td>
        {showCompany ? <td className="px-4 py-3">{entry.orgName ?? 'Platform'}</td> : null}
        <td className="px-4 py-3">{entry.actorName ?? (entry.actorId ? 'A user' : 'System')}</td>
        <td className="px-4 py-3">{what}</td>
        <td className="px-4 py-3 text-muted-foreground">
          {entry.changedFields.length > 0
            ? entry.changedFields.map((f) => f.replace(/_/g, ' ')).join(', ')
            : '—'}
        </td>
        <td className="px-4 py-3 text-right">
          {changes.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={open}
              aria-controls={detailsId}
              aria-label={`${open ? 'Hide' : 'Show'} details: ${what}`}
              onClick={onToggle}
            >
              {open ? 'Hide' : 'Show'}
            </Button>
          ) : null}
        </td>
      </tr>
      {open ? (
        <tr id={detailsId} className="bg-surface-muted">
          <td colSpan={showCompany ? 6 : 5} className="px-4 py-3">
            <table className="w-full text-sm">
              <caption className="sr-only">Changes: {what}</caption>
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 pr-4 font-medium">
                    Field
                  </th>
                  <th scope="col" className="py-1 pr-4 font-medium">
                    Before
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    After
                  </th>
                </tr>
              </thead>
              <tbody>
                {changes.map((c) => (
                  <tr key={c.field}>
                    <th scope="row" className="py-1 pr-4 text-left font-medium">
                      {c.field}
                    </th>
                    <td className="break-all py-1 pr-4">{c.before}</td>
                    <td className="break-all py-1">{c.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      ) : null}
    </Fragment>
  )
}
