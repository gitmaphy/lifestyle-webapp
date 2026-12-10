import { SidePanel } from '@/components/ui/side-panel'
import { PageError, PageLoading } from '@/components/ui/page-status'
import type { ClubSession } from '../api'
import { placesText } from '../format'
import { useAttendees } from '../hooks'

/** Staff: who is coming and who is waiting, in order. */
export function AttendeesPanel({
  orgId,
  session,
  when,
  onClose,
}: {
  orgId: string
  session: ClubSession
  when: string
  onClose: () => void
}) {
  const list = useAttendees(orgId, session.id)
  const coming = (list.data ?? []).filter((a) => a.status === 'joined')
  const waiting = (list.data ?? []).filter((a) => a.status === 'waitlisted')
  return (
    <SidePanel
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={session.title}
      description={`${when} · ${placesText(session)}`}
    >
      {list.isPending ? (
        <PageLoading label="Loading attendees…" />
      ) : list.isError ? (
        <PageError
          message="We couldn’t load who’s coming."
          retryLabel="Try again"
          onRetry={() => {
            void list.refetch()
          }}
        />
      ) : (
        <div className="flex flex-col gap-6">
          <section aria-labelledby="coming-heading">
            <h3 id="coming-heading" className="mb-2 text-sm font-semibold">
              Coming · {coming.length}
            </h3>
            {coming.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nobody yet.</p>
            ) : (
              <ol
                aria-labelledby="coming-heading"
                className="flex flex-col divide-y divide-border text-sm"
              >
                {coming.map((a) => (
                  <li key={a.userId} className="py-2">
                    {a.name}
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section aria-labelledby="waiting-heading">
            <h3 id="waiting-heading" className="mb-2 text-sm font-semibold">
              Waitlist · {waiting.length}
            </h3>
            {waiting.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nobody waiting.</p>
            ) : (
              <ol
                aria-labelledby="waiting-heading"
                className="flex flex-col divide-y divide-border text-sm"
              >
                {waiting.map((a) => (
                  <li key={a.userId} className="py-2">
                    {a.place}. {a.name}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </SidePanel>
  )
}
