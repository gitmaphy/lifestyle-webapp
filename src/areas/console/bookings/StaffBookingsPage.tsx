import { CalendarX2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import type { DaySlot } from '@/features/booking/api'
import { BookingDetailPanel } from '@/features/booking/components/BookingDetailPanel'
import { BookingGrid, type StaffCell } from '@/features/booking/components/BookingGrid'
import { CourtTypeSwitch } from '@/features/booking/components/CourtTypeSwitch'
import { DateBar } from '@/features/booking/components/DateBar'
import { NewBookingPanel } from '@/features/booking/components/NewBookingPanel'
import { buildGrid, clampDate, courtsOf, shiftDate, slotKey } from '@/features/booking/grid'
import { useLiveAvailability, useStaffBookingDay } from '@/features/booking/hooks'
import type { StaffSlot } from '@/features/booking/staff-api'
import {
  facilityTypeConfig,
  facilityTypeName,
  useFacilityTypes,
} from '@/features/facility-types/hooks'
import { useOrgSettings } from '@/features/org-settings/hooks'
import { formatPrice } from '@/lib/money'
import { formatSlotLabel } from '@/lib/slots'
import { clubToday } from '@/lib/zoned-time'

/** How far back front desk can look at the calendar. */
const HISTORY_DAYS = 30

/**
 * Console bookings calendar (CLAUDE.md §6.1): the member grid in its staff variant, with who
 * booked each time. Free time → book for a member or walk-in (or block); booking → move/cancel.
 */
export function StaffBookingsPage() {
  const org = useCurrentOrg()
  const settings = useOrgSettings(org.orgId)
  const types = useFacilityTypes()
  const [params, setParams] = useSearchParams()
  const [courtFilter, setCourtFilter] = useState('all')
  const [open, setOpen] = useState<StaffSlot | null>(null)
  useLiveAvailability(org.orgId)

  const options = org.enabledFeatures.map((key) => ({
    key,
    label: `${facilityTypeName(types.data, key)} ${facilityTypeConfig(types.data, key).resource.singular}`,
  }))
  const requestedType = params.get('type')
  const type = options.find((o) => o.key === requestedType)?.key ?? options[0]?.key ?? ''
  const today = clubToday(org.timezone)
  const maxDate = shiftDate(today, settings.data?.advanceDays ?? 0)
  const date = clampDate(params.get('date') ?? today, shiftDate(today, -HISTORY_DAYS), maxDate)
  const day = useStaffBookingDay(org.orgId, type, date, settings.isSuccess)
  const slots = useMemo(() => day.data ?? [], [day.data])
  const byKey = useMemo(() => new Map(slots.map((s) => [slotKey(s), s])), [slots])
  const courts = useMemo(() => courtsOf(slots), [slots])
  const groups = useMemo(() => buildGrid(slots, org.timezone), [slots, org.timezone])
  const shownCourts = courtFilter === 'all' ? courts : courts.filter((c) => c.id === courtFilter)
  const typeLabel = options.find((o) => o.key === type)?.label ?? ''
  const multiFacility = new Set(courts.map((c) => c.facilityId)).size > 1
  const freeSlots = slots.filter((s) => s.state === 'available')
  const canBlock = org.role === 'owner' || org.role === 'admin'
  const money = (amount: number) => formatPrice(amount, org.currency)

  function describe(slot: DaySlot): StaffCell {
    const info = byKey.get(slotKey(slot))
    const base = `${slot.resourceName}, ${formatSlotLabel(slot.start, slot.end, org.timezone).replace(' → ', ' to ')}`
    switch (slot.state) {
      case 'available':
        return { text: null, label: `${base}, free, book`, actionable: true }
      case 'booked': {
        const who = info?.bookedFor ?? 'a member'
        const finished = slot.end.getTime() <= Date.now()
        return {
          text: info?.bookedFor ?? 'Booked',
          label: `${base}, booked by ${who}${info?.walkIn ? ' (walk-in)' : ''}${finished ? ', finished' : ''}`,
          actionable: !finished,
        }
      }
      case 'blocked':
        return {
          text: null,
          label: `${base}, closed${info?.blockReason ? `: ${info.blockReason}` : ''}`,
          actionable: false,
        }
      case 'past':
        return { text: null, label: `${base}, already started`, actionable: false }
      case 'unavailable':
        return { text: null, label: `${base}, not bookable (no price)`, actionable: false }
    }
  }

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

  const openSlot = open ? (byKey.get(slotKey(open)) ?? open) : null

  return (
    <AppPage title="Bookings" subtitle="Who’s on each court. Click a free time to book it.">
      {options.length === 0 ? (
        <EmptyState
          icon={<CalendarX2 />}
          title="No courts to show"
          description="Ask the platform team to turn on a sport for this club."
        />
      ) : (
        <>
          <DateBar
            date={date}
            min={shiftDate(today, -HISTORY_DAYS)}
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
              <label htmlFor="staff-court-filter" className="text-sm font-medium">
                Show
              </label>
              <select
                id="staff-court-filter"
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
              message="We couldn’t load the bookings for this day."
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
              description="Try another date or court type, or set opening hours in Facilities."
            />
          ) : (
            <BookingGrid
              caption={`${typeLabel} bookings on ${date}`}
              courts={shownCourts}
              courtSubtitle={(c) => (multiFacility ? c.facilityName : typeLabel)}
              groups={groups}
              timeZone={org.timezone}
              money={money}
              isSelected={() => false}
              onToggle={(slot) => {
                setOpen(byKey.get(slotKey(slot)) ?? null)
              }}
              staff={{ describe }}
            />
          )}
        </>
      )}

      <NewBookingPanel
        key={open ? `new-${slotKey(open)}` : 'new'}
        orgId={org.orgId}
        timeZone={org.timezone}
        slot={openSlot?.state === 'available' ? openSlot : null}
        canBlock={canBlock}
        onClose={() => {
          setOpen(null)
        }}
      />
      <BookingDetailPanel
        key={open ? `booking-${slotKey(open)}` : 'booking'}
        timeZone={org.timezone}
        slot={openSlot?.state === 'booked' ? openSlot : null}
        freeSlots={freeSlots}
        onClose={() => {
          setOpen(null)
        }}
      />
    </AppPage>
  )
}
