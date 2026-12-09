import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { formatDayHeading, shiftDate } from '../grid'

/** Date header (CLAUDE.md §6.2): "Thu, Dec 3" + Today pill, prev / picker / next in the window. */
export function DateBar({
  date,
  min,
  max,
  onChange,
}: {
  date: string
  min: string
  max: string
  onChange: (date: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const heading = formatDayHeading(date)
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-xl font-semibold" aria-live="polite">
        <CalendarDays
          aria-hidden="true"
          className="size-5 text-muted-foreground"
          strokeWidth={1.5}
        />
        {heading}
        {date === min ? (
          <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
            Today
          </span>
        ) : null}
      </h2>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous day"
          disabled={date <= min}
          onClick={() => {
            onChange(shiftDate(date, -1))
          }}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <div className="relative">
          <Button
            variant="outline"
            size="icon"
            aria-label="Choose a date"
            onClick={() => {
              const el = input.current
              if (!el) return
              // The arrows reach every date too; the picker is a shortcut. Older browsers
              // without showPicker open the native picker on click.
              try {
                el.showPicker()
              } catch {
                el.click()
              }
            }}
          >
            <CalendarDays aria-hidden="true" />
          </Button>
          <input
            ref={input}
            type="date"
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0"
            value={date}
            min={min}
            max={max}
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value)
            }}
          />
        </div>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next day"
          disabled={date >= max}
          onClick={() => {
            onChange(shiftDate(date, 1))
          }}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
