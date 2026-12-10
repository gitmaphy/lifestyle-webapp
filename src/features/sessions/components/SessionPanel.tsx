import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { SidePanel } from '@/components/ui/side-panel'
import { clubTimeToDate, clubToday } from '@/lib/zoned-time'
import { describeSessionError, type SessionKind, type Venue } from '../api'
import { kindLabel } from '../format'
import { useCreateSession } from '../hooks'

const KINDS: readonly SessionKind[] = ['open_play', 'class', 'clinic']
const selectCls = 'min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm'

type Errors = Partial<Record<'title' | 'time' | 'capacity' | 'price' | 'weeks', string>>

/** Owner/admin: schedule a class, clinic or open play, optionally weekly. */
export function SessionPanel({
  orgId,
  currency,
  timeZone,
  venues,
  sportName,
  onClose,
}: {
  orgId: string
  currency: string
  timeZone: string
  venues: readonly Venue[]
  sportName: (key: string) => string
  onClose: () => void
}) {
  const [kind, setKind] = useState<SessionKind>('open_play')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [facilityId, setFacilityId] = useState(venues[0]?.id ?? '')
  const [courtId, setCourtId] = useState('')
  const [date, setDate] = useState(clubToday(timeZone))
  const [from, setFrom] = useState('18:00')
  const [until, setUntil] = useState('20:00')
  const [capacity, setCapacity] = useState('8')
  const [price, setPrice] = useState('0')
  const [weeks, setWeeks] = useState('1')
  const [errors, setErrors] = useState<Errors>({})
  const create = useCreateSession(orgId)
  const venue = venues.find((v) => v.id === facilityId)

  function submit() {
    const next: Errors = {}
    const start = clubTimeToDate(date, from, timeZone)
    const end = clubTimeToDate(date, until, timeZone)
    const cap = Number(capacity)
    const value = Number(price)
    const reps = Number(weeks)
    if (!title.trim()) next.title = 'Enter a title, like Friday open play.'
    if (!start || !end || end <= start) next.time = 'Choose an end time after the start time.'
    else if (start <= new Date()) next.time = 'Choose a time in the future.'
    if (!Number.isInteger(cap) || cap < 1 || cap > 200) next.capacity = 'Enter 1 to 200 places.'
    if (
      price.trim() === '' ||
      !Number.isFinite(value) ||
      value < 0 ||
      Math.round(value * 100) !== value * 100
    )
      next.price = 'Enter a price of 0 or more, like 150 or 150.50.'
    if (!Number.isInteger(reps) || reps < 1 || reps > 26) next.weeks = 'Repeat for 1 to 26 weeks.'
    setErrors(next)
    if (Object.keys(next).length > 0 || !start || !end) return
    create.mutate(
      {
        facilityId,
        courtId,
        kind,
        title,
        description,
        start,
        end,
        capacity: cap,
        price: value,
        weeks: reps,
      },
      {
        onSuccess: () => {
          toast.success(reps > 1 ? `${String(reps)} sessions scheduled` : 'Session scheduled')
          onClose()
        },
      },
    )
  }

  return (
    <SidePanel
      open
      onOpenChange={(open) => {
        if (!open && !create.isPending) onClose()
      }}
      title="Schedule a session"
      footer={
        <>
          <Button variant="ghost" disabled={create.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={create.isPending} onClick={submit}>
            {create.isPending ? 'Scheduling…' : 'Schedule session'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {create.isError ? (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {describeSessionError(create.error)}
          </p>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="session-kind" className="text-sm font-medium">
            Type
          </label>
          <select
            id="session-kind"
            className={selectCls}
            value={kind}
            onChange={(e) => {
              const picked = KINDS.find((k) => k === e.target.value)
              if (picked) setKind(picked)
            }}
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {kindLabel(k)}
              </option>
            ))}
          </select>
        </div>
        <FormField
          label="Title"
          maxLength={80}
          value={title}
          error={errors.title}
          onChange={(e) => {
            setTitle(e.target.value)
          }}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="session-description" className="text-sm font-medium">
            Description (optional)
          </label>
          <textarea
            id="session-description"
            rows={2}
            maxLength={500}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value)
            }}
            className="rounded-control border border-border-strong bg-surface px-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="session-facility" className="text-sm font-medium">
            Facility
          </label>
          <select
            id="session-facility"
            className={selectCls}
            value={facilityId}
            onChange={(e) => {
              setFacilityId(e.target.value)
              setCourtId('')
            }}
          >
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} · {sportName(v.facilityType)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="session-court" className="text-sm font-medium">
            Court
          </label>
          <p id="session-court-help" className="text-sm text-muted-foreground">
            A court is held for the session, so nobody can book it then.
          </p>
          <select
            id="session-court"
            aria-describedby="session-court-help"
            className={selectCls}
            value={courtId}
            onChange={(e) => {
              setCourtId(e.target.value)
            }}
          >
            <option value="">No court (gym floor, studio…)</option>
            {(venue?.courts ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <fieldset
          className="flex flex-col gap-2"
          aria-describedby={errors.time ? 'session-time-error' : undefined}
        >
          <legend className="text-sm font-medium">When (club time)</legend>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              aria-label="Date"
              value={date}
              min={clubToday(timeZone)}
              onChange={(e) => {
                setDate(e.target.value)
              }}
              className={selectCls}
            />
            <input
              type="time"
              aria-label="From"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value)
              }}
              className={selectCls}
            />
            <span aria-hidden="true">to</span>
            <input
              type="time"
              aria-label="Until"
              value={until}
              onChange={(e) => {
                setUntil(e.target.value)
              }}
              className={selectCls}
            />
          </div>
          {errors.time ? (
            <p id="session-time-error" className="text-sm text-danger">
              {errors.time}
            </p>
          ) : null}
        </fieldset>
        <FormField
          label="Places"
          inputMode="numeric"
          value={capacity}
          error={errors.capacity}
          onChange={(e) => {
            setCapacity(e.target.value)
          }}
        />
        <FormField
          label={`Price per person (${currency})`}
          hint="0 for free. Paid at the club."
          inputMode="decimal"
          value={price}
          error={errors.price}
          onChange={(e) => {
            setPrice(e.target.value)
          }}
        />
        <FormField
          label="Repeat weekly for (weeks)"
          hint="1 for a one-off session."
          inputMode="numeric"
          value={weeks}
          error={errors.weeks}
          onChange={(e) => {
            setWeeks(e.target.value)
          }}
        />
      </div>
    </SidePanel>
  )
}
