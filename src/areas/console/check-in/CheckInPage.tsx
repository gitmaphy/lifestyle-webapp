import { CircleAlert, CircleCheck, Dumbbell } from 'lucide-react'
import { useId, useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { useFindMembers } from '@/features/booking/hooks'
import type { MemberMatch } from '@/features/booking/staff-api'
import { checkInErrorReason } from '@/features/check-ins/api'
import { reasonText } from '@/features/check-ins/format'
import { useCheckIn, useCheckInStatus, useTodayCheckIns } from '@/features/check-ins/hooks'
import { formatDay } from '@/features/memberships/format'
import { useIsSupportView } from '@/features/support/support-context'

/**
 * Front desk gym check-in (phone-first): find a member by name or email, see whether their
 * membership lets them in, check them in. The database decides (check_in RPC).
 */
export function CheckInPage() {
  const org = useCurrentOrg()
  const support = useIsSupportView()
  const canCheckIn =
    !support &&
    org.status === 'active' &&
    (org.role === 'owner' || org.role === 'admin' || org.role === 'staff')
  const gymOn = org.enabledFeatures.includes('gym')
  const [query, setQuery] = useState('')
  const [member, setMember] = useState<MemberMatch | null>(null)
  const [announce, setAnnounce] = useState('')
  const members = useFindMembers(org.orgId, canCheckIn && gymOn && !member ? query : '')
  const status = useCheckInStatus(org.orgId, member?.userId ?? null)
  const today = useTodayCheckIns(org.orgId)
  const checkIn = useCheckIn(org.orgId)
  const base = useId().replace(/:/g, '')
  const time = (d: Date) => formatInTimeZone(d, org.timezone, 'h:mm a')

  if (!gymOn) {
    return (
      <AppPage title="Gym check-in">
        <Card>
          <EmptyState
            icon={<Dumbbell />}
            title="The gym isn’t turned on"
            description="Gym check-in appears when the gym is enabled for this club."
          />
        </Card>
      </AppPage>
    )
  }

  function doCheckIn(m: MemberMatch) {
    if (checkIn.isPending) return
    checkIn.mutate(m.userId, {
      onSuccess: () => {
        const text = `${m.name} checked in at ${time(new Date())}`
        toast.success(text)
        setAnnounce(text)
        setMember(null)
        setQuery('')
      },
    })
  }

  const s = status.data
  const failed = checkIn.isError ? checkInErrorReason(checkIn.error) : null

  return (
    <AppPage title="Gym check-in" subtitle="Find a member, check their membership, let them in.">
      <p role="status" className="sr-only">
        {announce}
      </p>
      {canCheckIn ? (
        <Card>
          <CardHeader title="Find a member" />
          {member === null ? (
            <div className="flex flex-col gap-3">
              <label htmlFor={`${base}-q`} className="text-sm font-medium">
                Name or email
              </label>
              <input
                id={`${base}-q`}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setAnnounce('')
                }}
                aria-describedby={`${base}-q-help`}
                className="min-h-12 rounded-control border border-border-strong bg-surface px-3 text-base"
              />
              <p id={`${base}-q-help`} className="text-sm text-muted-foreground">
                Type at least 2 letters.
              </p>
              {members.isError ? (
                <p role="alert" className="text-sm text-danger">
                  We couldn’t search. Check your connection and try again.
                </p>
              ) : null}
              {query.trim().length >= 2 && members.data ? (
                members.data.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No members match “{query.trim()}”.
                  </p>
                ) : (
                  <ul aria-label="Matching members" className="flex flex-col gap-2">
                    {members.data.map((m) => (
                      <li key={m.userId}>
                        <button
                          type="button"
                          onClick={() => {
                            checkIn.reset()
                            setMember(m)
                          }}
                          className="flex min-h-12 w-full flex-col items-start rounded-control border border-border px-3 py-2 text-left hover:bg-surface-muted"
                        >
                          <span className="font-medium">{m.name}</span>
                          <span className="text-sm text-muted-foreground">{m.email}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : null}
            </div>
          ) : (
            <section aria-labelledby={`${base}-member`} className="flex flex-col gap-4">
              <div>
                <h3 id={`${base}-member`} className="text-lg font-semibold">
                  {member.name}
                </h3>
                <p className="text-sm text-muted-foreground">{member.email}</p>
              </div>
              {status.isPending ? (
                <p className="text-sm text-muted-foreground">Checking their membership…</p>
              ) : status.isError || !s ? (
                <p role="alert" className="text-sm text-danger">
                  We couldn’t check their membership. Please try again.
                </p>
              ) : (
                <>
                  {s.planName ? (
                    <p className="text-sm">
                      {s.planName}
                      {s.endsOn ? ` · until ${formatDay(s.endsOn)}` : ''}
                      {s.visitsLeft !== null ? ` · ${String(s.visitsLeft)} visits left` : ''}
                    </p>
                  ) : null}
                  {s.reason === null ? (
                    <p className="flex items-center gap-2 font-medium text-success">
                      <CircleCheck aria-hidden="true" className="size-5" />
                      Can check in
                    </p>
                  ) : (
                    <p className="flex items-start gap-2 font-medium text-danger">
                      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                      {reasonText(s.reason, s, org.timezone)}
                    </p>
                  )}
                  {checkIn.isError ? (
                    <p
                      role="alert"
                      className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger"
                    >
                      {failed
                        ? reasonText(failed, s, org.timezone)
                        : 'Couldn’t check them in. Check your connection and try again.'}
                    </p>
                  ) : null}
                </>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                {s?.reason === null ? (
                  <Button
                    className="min-h-12 w-full sm:w-auto"
                    disabled={checkIn.isPending}
                    onClick={() => {
                      doCheckIn(member)
                    }}
                  >
                    {checkIn.isPending ? 'Checking in…' : `Check in ${member.name}`}
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  className="min-h-12 w-full sm:w-auto"
                  disabled={checkIn.isPending}
                  onClick={() => {
                    setMember(null)
                  }}
                >
                  Find someone else
                </Button>
              </div>
            </section>
          )}
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title={`Checked in today${today.data ? ` · ${String(today.data.length)}` : ''}`}
        />
        {today.isPending ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : today.isError ? (
          <p role="alert" className="text-sm text-danger">
            We couldn’t load today’s check-ins. Please try again.
          </p>
        ) : today.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody yet today.</p>
        ) : (
          <ul
            aria-label="Checked in today"
            className="flex flex-col divide-y divide-border text-sm"
          >
            {today.data.map((c) => (
              <li key={c.id} className="flex justify-between gap-3 py-2">
                <span className="font-medium">{c.name}</span>
                <span className="tabular-nums text-muted-foreground">{time(c.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AppPage>
  )
}
