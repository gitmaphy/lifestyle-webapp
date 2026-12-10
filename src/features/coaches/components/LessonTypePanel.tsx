import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { SidePanel } from '@/components/ui/side-panel'
import { describeCoachError, type LessonType } from '../api'
import { lessonLength } from '../format'
import { useSaveLessonType } from '../hooks'

const LENGTHS = [30, 60, 90, 120, 150, 180, 210, 240] as const

/** Owner/admin: a lesson type: sport, length and one price that includes the court. */
export function LessonTypePanel({
  orgId,
  currency,
  lessonType,
  sports,
  onClose,
}: {
  orgId: string
  currency: string
  lessonType: LessonType | null
  sports: readonly { key: string; name: string }[]
  onClose: () => void
}) {
  const [name, setName] = useState(lessonType?.name ?? '')
  const [sport, setSport] = useState(lessonType?.facilityType ?? sports[0]?.key ?? '')
  const [minutes, setMinutes] = useState(String(lessonType?.minutes ?? 60))
  const [price, setPrice] = useState(lessonType ? String(lessonType.price) : '')
  const [active, setActive] = useState(lessonType?.active ?? true)
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({})
  const save = useSaveLessonType(orgId)

  function submit() {
    const next: { name?: string; price?: string } = {}
    const value = Number(price)
    if (!name.trim()) next.name = 'Enter a name, like Private lesson.'
    if (
      price.trim() === '' ||
      !Number.isFinite(value) ||
      value < 0 ||
      Math.round(value * 100) !== value * 100
    )
      next.price = 'Enter a price of 0 or more, like 1200 or 1200.50.'
    setErrors(next)
    if (next.name || next.price) return
    save.mutate(
      {
        input: { facilityType: sport, name, minutes: Number(minutes), price: value, active },
        ...(lessonType ? { id: lessonType.id } : {}),
      },
      {
        onSuccess: () => {
          toast.success(lessonType ? 'Lesson saved' : 'Lesson added')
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
      title={lessonType ? 'Edit lesson' : 'Add a lesson'}
      footer={
        <>
          <Button variant="ghost" disabled={save.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={save.isPending} onClick={submit}>
            {save.isPending ? 'Saving…' : lessonType ? 'Save lesson' : 'Add lesson'}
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
        <FormField
          label="Name"
          maxLength={80}
          value={name}
          error={errors.name}
          onChange={(e) => {
            setName(e.target.value)
          }}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lesson-sport" className="text-sm font-medium">
            Sport
          </label>
          <select
            id="lesson-sport"
            value={sport}
            onChange={(e) => {
              setSport(e.target.value)
            }}
            className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
          >
            {sports.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lesson-length" className="text-sm font-medium">
            Length
          </label>
          <select
            id="lesson-length"
            value={minutes}
            onChange={(e) => {
              setMinutes(e.target.value)
            }}
            className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
          >
            {LENGTHS.map((m) => (
              <option key={m} value={String(m)}>
                {lessonLength(m)}
              </option>
            ))}
          </select>
        </div>
        <FormField
          label={`Price (${currency})`}
          hint="One price for the lesson, court included. Paid at the club."
          inputMode="decimal"
          value={price}
          error={errors.price}
          onChange={(e) => {
            setPrice(e.target.value)
          }}
        />
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={active}
            onChange={(e) => {
              setActive(e.target.checked)
            }}
          />
          Members can book it
        </label>
      </div>
    </SidePanel>
  )
}
