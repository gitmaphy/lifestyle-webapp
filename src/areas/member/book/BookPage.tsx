import { CalendarX2, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { NavLink, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import type { DaySlot } from '@/features/booking/api'
import { BookingGrid } from '@/features/booking/components/BookingGrid'
import { CourtTypeSwitch } from '@/features/booking/components/CourtTypeSwitch'
import { DateBar } from '@/features/booking/components/DateBar'
import { SelectionBar } from '@/features/booking/components/SelectionBar'
import { buildGrid, clampDate, courtsOf, shiftDate, slotKey } from '@/features/booking/grid'
import { useBookingDay } from '@/features/booking/hooks'
import {
  facilityTypeConfig,
  facilityTypeName,
  useFacilityTypes,
} from '@/features/facility-types/hooks'
import { useOrgSettings } from '@/features/org-settings/hooks'
import { formatMoney, formatPrice } from '@/lib/money'
import { formatSlotLabel } from '@/lib/slots'
import { clubToday } from '@/lib/zoned-time'

type Selected = DaySlot & { date: string }

/** Member Book tab (CLAUDE.md §6.2, reference layout). Date and court type live in the URL. */
export function BookPage() {
  const org = useCurrentOrg()
  const settings = useOrgSettings(org.orgId)
  const types = useFacilityTypes()
  const [params, setParams] = useSearchParams()
  const [selected, setSelected] = useState(() => new Map<string, Selected>())
  const [courtFilter, setCourtFilter] = useState('all')

  const money = (amount: number) => formatPrice(amount, org.currency)
  const options = org.enabledFeatures.map((key) => ({
    key,
    label: `${facilityTypeName(types.data, key)} ${facilityTypeConfig(types.data, key).resource.singular}`,
  }))
  const requestedType = params.get('type')
  const type = options.find((o) => o.key === requestedType)?.key ?? options[0]?.key ?? ''
  const today = clubToday(org.timezone)
  const maxDate = shiftDate(today, settings.data?.advanceDays ?? 0)
  const date = clampDate(params.get('date'), today, maxDate)

  const day = useBookingDay(org.orgId, type, date, settings.isSuccess)
  const courts = useMemo(() => courtsOf(day.data ?? []), [day.data])
  const groups = useMemo(() => buildGrid(day.data ?? [], org.timezone), [day.data, org.timezone])
  const shownCourts = courtFilter === 'all' ? courts : courts.filter((c) => c.id === courtFilter)
  const typeLabel = options.find((o) => o.key === type)?.label ?? ''
  const multiFacility = new Set(courts.map((c) => c.facilityId)).size > 1

  // A selected slot that someone else just took is removed, and the member is told.
  useEffect(() => {
    if (!day.data) return
    const lost: Selected[] = []
    for (const slot of day.data) {
      const mine = selected.get(slotKey(slot))
      if (mine && slot.state !== 'available') lost.push(mine)
    }
    if (lost.length === 0) return
    setSelected((current) => {
      const next = new Map(current)
      for (const s of lost) next.delete(slotKey(s))
      return next
    })
    for (const s of lost) {
      toast.error(
        `${s.resourceName}, ${formatSlotLabel(s.start, s.end, org.timezone)} was just taken, so we removed it.`,
      )
    }
  }, [day.data, selected, org.timezone])

  function update(next: { type?: string; date?: string }) {
    setParams(
      (current) => {
        const p = new URLSearchParams(current)
        if (next.type !== undefined) p.set('type', next.type)
        if (next.date !== undefined) p.set('date', next.date)
        return p
      },
      { replace: true },
    )
  }

  function toggle(slot: DaySlot) {
    setSelected((current) => {
      const next = new Map(current)
      const key = slotKey(slot)
      if (next.has(key)) next.delete(key)
      else {
        if (!(settings.data?.multiDayEnabled ?? false)) {
          // One club day at a time: picking a slot on another day starts a new selection.
          for (const [k, s] of next) if (s.date !== date) next.delete(k)
        }
        next.set(key, { ...slot, date })
      }
      return next
    })
  }

  const total = [...selected.values()].reduce((sum, s) => sum + (s.price ?? 0), 0)
  const selectedDates = new Set([...selected.values()].map((s) => s.date)).size

  return (
    <AppPage title="Book a court">
      <nav aria-label="Booking" className="border-b border-border">
        <ul className="flex gap-6">
          <li>
            <NavLink
              to={`/c/${org.slug}/book`}
              end
              className="-mb-px inline-flex min-h-11 items-center border-b-2 border-primary px-1 font-semibold text-foreground"
            >
              Book
            </NavLink>
          </li>
        </ul>
      </nav>

      {settings.data?.multiDayEnabled ? (
        <div className="rounded-panel border border-primary/30 bg-primary-soft px-4 py-3">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <Sparkles aria-hidden="true" className="size-4 text-primary" />
            Multi-day booking is on
          </p>
          <p className="text-sm text-muted-foreground">
            Book across several dates in one reservation.
          </p>
        </div>
      ) : null}

      {options.length === 0 ? (
        <EmptyState
          icon={<CalendarX2 />}
          title="Nothing to book yet"
          description="This club hasn’t opened any courts for online booking."
        />
      ) : (
        <>
          <DateBar
            date={date}
            min={today}
            max={maxDate}
            onChange={(d) => {
              update({ date: d })
            }}
          />
          <CourtTypeSwitch
            orgId={org.orgId}
            options={options}
            value={type}
            money={money}
            onChange={(t) => {
              setCourtFilter('all')
              update({ type: t })
            }}
          />
          {courts.length > 2 ? (
            <div className="flex items-center gap-2 sm:hidden">
              <label htmlFor="court-filter" className="text-sm font-medium">
                Show
              </label>
              <select
                id="court-filter"
                value={courtFilter}
                onChange={(e) => {
                  setCourtFilter(e.target.value)
                }}
                className="min-h-11 flex-1 rounded-control border border-border-strong bg-surface px-3 text-sm"
              >
                <option value="all">All courts</option>
                {courts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {day.isError ? (
            <ErrorState
              message="We couldn’t load the courts for this day."
              onRetry={() => {
                void day.refetch()
              }}
            />
          ) : day.isPending ? (
            <Skeleton className="h-96 w-full rounded-panel" />
          ) : courts.length === 0 ? (
            <EmptyState
              icon={<CalendarX2 />}
              title="No courts open this day"
              description="Try another date or court type."
            />
          ) : (
            <BookingGrid
              caption={`${typeLabel} times on ${date}`}
              courts={shownCourts}
              courtSubtitle={(c) => (multiFacility ? c.facilityName : typeLabel)}
              groups={groups}
              timeZone={org.timezone}
              money={money}
              isSelected={(slot) => selected.has(slotKey(slot))}
              onToggle={toggle}
            />
          )}

          <SelectionBar
            count={selected.size}
            dates={selectedDates}
            total={formatMoney(total, org.currency)}
            onClear={() => {
              setSelected(new Map())
            }}
          />
        </>
      )}
    </AppPage>
  )
}
