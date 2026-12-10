import { useFromPrice } from '@/features/pricing/hooks'
import { cn } from '@/lib/utils'

export type CourtTypeOption = { key: string; label: string }

/** Segmented control, one option per enabled facility type, with "from ₱265/hr" under each. */
export function CourtTypeSwitch({
  orgId,
  options,
  value,
  money,
  onChange,
}: {
  orgId: string
  options: readonly CourtTypeOption[]
  value: string
  money: (amount: number) => string
  onChange: (key: string) => void
}) {
  if (options.length < 2) return null
  return (
    <fieldset className="grid auto-cols-fr grid-flow-col gap-1 rounded-panel bg-surface-muted p-1">
      <legend className="sr-only">Court type</legend>
      {options.map((option) => (
        <label
          key={option.key}
          className={cn(
            'flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-control px-3 py-2 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
            option.key === value
              ? 'bg-surface font-semibold text-foreground shadow-card'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <input
            type="radio"
            name="court-type"
            value={option.key}
            checked={option.key === value}
            onChange={() => {
              onChange(option.key)
            }}
            className="sr-only"
          />
          {option.label}
          <FromPrice orgId={orgId} facilityType={option.key} money={money} />
        </label>
      ))}
    </fieldset>
  )
}

function FromPrice({
  orgId,
  facilityType,
  money,
}: {
  orgId: string
  facilityType: string
  money: (amount: number) => string
}) {
  const from = useFromPrice(orgId, facilityType)
  if (typeof from.data !== 'number') return null
  return <span className="text-xs font-medium text-primary">from {money(from.data)}/hr</span>
}
