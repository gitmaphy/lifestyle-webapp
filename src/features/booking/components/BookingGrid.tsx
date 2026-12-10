import { Ban, Check, Lock } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'
import type { DaySlot } from '../api'
import { cellLabel, type Court, type GridGroup } from '../grid'

type Props = {
  caption: string
  courts: readonly Court[]
  /** Shown under each court name ("Pickleball Court", or the facility name). */
  courtSubtitle: (court: Court) => string
  groups: readonly GridGroup[]
  timeZone: string
  money: (amount: number) => string
  isSelected: (slot: DaySlot) => boolean
  onToggle: (slot: DaySlot) => void
  /**
   * Staff variant (console calendar): denser rows, no prices, and every cell says what it holds
   * (who booked, why it's closed). Actionable cells open a panel instead of being selected.
   */
  staff?: { describe: (slot: DaySlot) => StaffCell }
}

export type StaffCell = {
  /** Visible text in the cell, e.g. the member's name. */
  text: string | null
  /** Accessible name, e.g. "Court 2, 9:00 to 10:00 AM, booked by Member 1". */
  label: string
  actionable: boolean
}

/**
 * Time × court grid (CLAUDE.md §6.2): sticky time column with range and price, one column per
 * court, part-of-day group rows. One cell is in the tab order (roving tabindex); arrow keys,
 * Home and End move between cells; Enter or Space selects.
 */
export function BookingGrid({
  caption,
  courts,
  courtSubtitle,
  groups,
  timeZone,
  money,
  isSelected,
  onToggle,
  staff,
}: Props) {
  const rows = groups.flatMap((g) => g.rows)
  const [active, setActive] = useState({ row: 0, col: 0 })
  const cellRefs = useRef(new Map<string, HTMLButtonElement>())
  const row = Math.min(active.row, Math.max(rows.length - 1, 0))
  const col = Math.min(active.col, Math.max(courts.length - 1, 0))

  function move(nextRow: number, nextCol: number) {
    const r = Math.max(0, Math.min(rows.length - 1, nextRow))
    const c = Math.max(0, Math.min(courts.length - 1, nextCol))
    setActive({ row: r, col: c })
    cellRefs.current.get(`${String(r)}:${String(c)}`)?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, r: number, c: number) {
    switch (event.key) {
      case 'ArrowDown':
        move(r + 1, c)
        break
      case 'ArrowUp':
        move(r - 1, c)
        break
      case 'ArrowRight':
        move(r, c + 1)
        break
      case 'ArrowLeft':
        move(r, c - 1)
        break
      case 'Home':
        move(event.ctrlKey ? 0 : r, 0)
        break
      case 'End':
        move(event.ctrlKey ? rows.length - 1 : r, courts.length - 1)
        break
      default:
        return
    }
    event.preventDefault()
  }

  let rowIndex = -1
  return (
    <div className="overflow-x-auto rounded-panel border border-border bg-surface">
      <p id="booking-grid-help" className="sr-only">
        Use the arrow keys to move between times and courts.{' '}
        {staff
          ? 'Press Enter to book a free time or open a booking.'
          : 'Press Enter or Space to select a slot.'}
      </p>
      <table
        className="w-full min-w-max border-separate border-spacing-0 text-sm"
        aria-describedby="booking-grid-help"
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky top-0 left-0 z-20 w-36 border-b border-border bg-surface-muted px-3 py-3 text-left font-semibold"
            >
              Time
            </th>
            {courts.map((court) => (
              <th
                key={court.id}
                scope="col"
                className="min-w-28 border-b border-border bg-surface-muted px-2 py-3 text-center font-semibold"
              >
                {court.name}
                <span className="block text-xs font-normal text-muted-foreground">
                  {courtSubtitle(court)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.part}>
            <tr>
              <th
                scope="colgroup"
                colSpan={courts.length + 1}
                className="border-b border-border bg-surface-muted/60 p-0 text-left"
              >
                <span className="sticky left-0 inline-block px-3 py-2 font-medium text-muted-foreground">
                  {group.label}
                </span>
              </th>
            </tr>
            {group.rows.map((gridRow) => {
              rowIndex += 1
              const r = rowIndex
              return (
                <tr key={gridRow.key}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-b border-border bg-surface px-3 py-2 text-left align-middle font-medium whitespace-nowrap"
                  >
                    {gridRow.label}
                    {staff ? null : (
                      <span className="block text-xs font-semibold text-primary tabular-nums">
                        {gridRow.fromPrice === null ? 'No price' : money(gridRow.fromPrice)}
                      </span>
                    )}
                  </th>
                  {courts.map((court, c) => {
                    const slot = gridRow.cells.get(court.id)
                    return (
                      <td
                        key={court.id}
                        className={cn('border-b border-l border-border', staff ? 'p-1' : 'p-1.5')}
                      >
                        {slot ? (
                          <Cell
                            slot={slot}
                            selected={isSelected(slot)}
                            staff={staff?.describe(slot)}
                            label={cellLabel(slot, timeZone, money, isSelected(slot))}
                            tabIndex={r === row && c === col ? 0 : -1}
                            refCallback={(el) => {
                              const key = `${String(r)}:${String(c)}`
                              if (el) cellRefs.current.set(key, el)
                              else cellRefs.current.delete(key)
                            }}
                            onFocus={() => {
                              setActive({ row: r, col: c })
                            }}
                            onKeyDown={(e) => {
                              onKeyDown(e, r, c)
                            }}
                            onToggle={onToggle}
                          />
                        ) : (
                          <span className="flex min-h-11 items-center justify-center text-xs text-muted-foreground">
                            Closed
                          </span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>
    </div>
  )
}

function Cell({
  slot,
  selected,
  staff,
  label,
  tabIndex,
  refCallback,
  onFocus,
  onKeyDown,
  onToggle,
}: {
  slot: DaySlot
  selected: boolean
  staff: StaffCell | undefined
  label: string
  tabIndex: number
  refCallback: (el: HTMLButtonElement | null) => void
  onFocus: () => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
  onToggle: (slot: DaySlot) => void
}) {
  const selectable = staff ? staff.actionable : slot.state === 'available'
  return (
    <button
      ref={refCallback}
      type="button"
      tabIndex={tabIndex}
      aria-label={staff ? staff.label : label}
      aria-pressed={selectable && !staff ? selected : undefined}
      aria-disabled={selectable ? undefined : true}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      onClick={() => {
        if (selectable) onToggle(slot)
      }}
      className={cn(
        'flex min-h-11 w-full scroll-ml-40 scroll-mb-28 items-center justify-center gap-1 rounded-control text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none',
        staff && 'max-w-36 min-w-24 px-1.5 md:min-h-9',
        selectable &&
          !selected &&
          'border border-border bg-surface-muted hover:border-primary hover:bg-primary-soft',
        selected && 'bg-primary text-primary-foreground',
        slot.state === 'booked' &&
          (staff && selectable
            ? 'border border-primary/40 bg-primary-soft text-foreground hover:border-primary'
            : 'cursor-not-allowed bg-border/70 text-muted-foreground'),
        slot.state === 'blocked' && 'cursor-not-allowed bg-warning-soft text-warning',
        (slot.state === 'past' || slot.state === 'unavailable') &&
          'cursor-not-allowed bg-surface text-muted-foreground',
      )}
    >
      {staff?.text && slot.state === 'booked' ? (
        <span className="truncate">{staff.text}</span>
      ) : (
        <CellContent slot={slot} selected={selected} />
      )}
    </button>
  )
}

function CellContent({ slot, selected }: { slot: DaySlot; selected: boolean }) {
  if (selected) {
    return (
      <>
        <Check aria-hidden="true" className="size-4" />
        Selected
      </>
    )
  }
  switch (slot.state) {
    case 'available':
      return null
    case 'booked':
      return <>Booked</>
    case 'blocked':
      return (
        <>
          <Lock aria-hidden="true" className="size-3.5" />
          Closed
        </>
      )
    case 'past':
      return <>Past</>
    case 'unavailable':
      return (
        <>
          <Ban aria-hidden="true" className="size-3.5" />
          Not bookable
        </>
      )
  }
}
