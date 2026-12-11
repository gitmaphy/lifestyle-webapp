import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { SidePanel } from '@/components/ui/side-panel'
import { describeCoachError, type AvailabilityWindow, type Coach } from '../api'
import { weekdayName } from '../format'
import { useSaveCoach } from '../hooks'

type DayRow = { on: boolean; start: string; end: string }
const WEEK = [1, 2, 3, 4, 5, 6, 7] as const

function toRows(windows: readonly AvailabilityWindow[]): DayRow[] {
  return WEEK.map((d) => {
    const w = windows.find((x) => x.weekday === d)
    return w
      ? { on: true, start: w.start, end: w.end }
      : { on: false, start: '08:00', end: '12:00' }
  })
}

/**
 * Owner/admin: a coach's profile, sports and weekly hours (one window a day, club time).
 * People get the coach role from the platform admin; here the club sets up their profile.
 */
export function CoachPanel({
  orgId,
  coach,
  candidates,
  sports,
  onClose,
}: {
  orgId: string
  /** null = new coach. */
  coach: Coach | null
  /** People with the coach role and no profile yet (new coach only). */
  candidates: readonly { userId: string; name: string }[]
  sports: readonly { key: string; name: string }[]
  onClose: () => void
}) {
  const [userId, setUserId] = useState(coach?.userId ?? '')
  const [name, setName] = useState(coach?.name ?? '')
  const [bio, setBio] = useState(coach?.bio ?? '')
  const [types, setTypes] = useState<string[]>(coach?.facilityTypes ?? [])
  const [active, setActive] = useState(coach?.active ?? true)
  const [days, setDays] = useState<DayRow[]>(toRows(coach?.availability ?? []))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useSaveCoach(orgId)

  function submit() {
    const next: Record<string, string> = {}
    if (!userId) next.userId = 'Choose the person.'
    if (!name.trim()) next.name = 'Enter the name members will see.'
    if (types.length === 0) next.sports = 'Choose at least one sport.'
    days.forEach((d, i) => {
      if (d.on && !(d.end > d.start)) next[`day${String(i)}`] = 'End after the start time.'
    })
    setErrors(next)
    if (Object.keys(next).length > 0) return
    save.mutate(
      {
        userId,
        name,
        bio,
        facilityTypes: types,
        active,
        availability: days.flatMap((d, i) =>
          d.on ? [{ weekday: i + 1, start: d.start, end: d.end }] : [],
        ),
      },
      {
        onSuccess: () => {
          toast.success(coach ? 'Coach saved' : 'Coach added')
          onClose()
        },
      },
    )
  }

  return (
    <SidePanel
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose()
      }}
      title={coach ? `Edit ${coach.name}` : 'Add a coach'}
      footer={
        <>
          <Button variant="ghost" disabled={save.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={save.isPending} onClick={submit}>
            {save.isPending ? 'Saving…' : coach ? 'Save coach' : 'Add coach'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {save.isError ? (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {describeCoachError(save.error)}
          </p>
        ) : null}
        {coach === null ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="coach-user" className="text-sm font-medium">
              Person
            </label>
            <p id="coach-user-help" className="text-sm text-muted-foreground">
              People with the coach role. Add a new coach under Settings → Staff & roles first.
            </p>
            <select
              id="coach-user"
              value={userId}
              aria-invalid={errors.userId ? true : undefined}
              aria-describedby={
                errors.userId ? 'coach-user-help coach-user-error' : 'coach-user-help'
              }
              onChange={(e) => {
                setUserId(e.target.value)
                const picked = candidates.find((c) => c.userId === e.target.value)
                if (picked && !name.trim()) setName(picked.name)
              }}
              className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
            >
              <option value="">Choose a person</option>
              {candidates.map((c) => (
                <option key={c.userId} value={c.userId}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.userId ? (
              <p id="coach-user-error" className="text-sm text-danger">
                {errors.userId}
              </p>
            ) : null}
          </div>
        ) : null}
        <FormField
          label="Name members see"
          maxLength={80}
          value={name}
          error={errors.name}
          onChange={(e) => {
            setName(e.target.value)
          }}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="coach-bio" className="text-sm font-medium">
            About (optional)
          </label>
          <textarea
            id="coach-bio"
            maxLength={500}
            rows={3}
            value={bio}
            onChange={(e) => {
              setBio(e.target.value)
            }}
            className="rounded-control border border-border-strong bg-surface px-3 py-2 text-sm"
          />
        </div>
        <fieldset
          className="flex flex-col gap-2"
          aria-describedby={errors.sports ? 'coach-sports-error' : undefined}
        >
          <legend className="text-sm font-medium">Sports they teach</legend>
          {sports.map((s) => (
            <label key={s.key} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={types.includes(s.key)}
                onChange={(e) => {
                  setTypes((t) => (e.target.checked ? [...t, s.key] : t.filter((x) => x !== s.key)))
                }}
              />
              {s.name}
            </label>
          ))}
          {errors.sports ? (
            <p id="coach-sports-error" className="text-sm text-danger">
              {errors.sports}
            </p>
          ) : null}
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Weekly hours (club time)</legend>
          {days.map((d, i) => {
            const label = weekdayName(i + 1)
            const err = errors[`day${String(i)}`]
            return (
              <div key={label} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex min-h-11 w-20 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-5 accent-primary"
                      checked={d.on}
                      onChange={(e) => {
                        setDays((all) =>
                          all.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)),
                        )
                      }}
                    />
                    {label}
                  </label>
                  {d.on ? (
                    <>
                      <input
                        type="time"
                        aria-label={`${label} from`}
                        value={d.start}
                        onChange={(e) => {
                          setDays((all) =>
                            all.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)),
                          )
                        }}
                        aria-invalid={err ? true : undefined}
                        aria-describedby={err ? `coach-day-${String(i)}-error` : undefined}
                        className="min-h-11 rounded-control border border-border-strong bg-surface px-2 text-sm"
                      />
                      <span aria-hidden="true">to</span>
                      <input
                        type="time"
                        aria-label={`${label} until`}
                        value={d.end}
                        onChange={(e) => {
                          setDays((all) =>
                            all.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)),
                          )
                        }}
                        aria-invalid={err ? true : undefined}
                        aria-describedby={err ? `coach-day-${String(i)}-error` : undefined}
                        className="min-h-11 rounded-control border border-border-strong bg-surface px-2 text-sm"
                      />
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground">Not available</span>
                  )}
                </div>
                {err ? (
                  <p id={`coach-day-${String(i)}-error`} className="text-sm text-danger">
                    {err}
                  </p>
                ) : null}
              </div>
            )
          })}
        </fieldset>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={active}
            onChange={(e) => {
              setActive(e.target.checked)
            }}
          />
          Taking lessons (shown to members)
        </label>
      </div>
    </SidePanel>
  )
}
