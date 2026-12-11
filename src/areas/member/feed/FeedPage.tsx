import { Megaphone } from 'lucide-react'
import { AppPage } from '@/components/layout/page'
import { Card } from '@/components/ui/card'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { BookTabs } from '@/features/coaches/components/BookTabs'
import { PostCard } from '@/features/feed/components/PostCard'
import { useFeed } from '@/features/feed/hooks'
import { clubToday } from '@/lib/zoned-time'

/** Member Feed tab: club news, pinned first. */
export function MemberFeedPage() {
  const org = useCurrentOrg()
  const feed = useFeed(org.orgId)
  return (
    <AppPage title="Club feed">
      <BookTabs orgId={org.orgId} slug={org.slug} today={clubToday(org.timezone)} />
      {feed.isPending ? (
        <PageLoading label="Loading the feed…" />
      ) : feed.isError ? (
        <PageError
          message="We couldn’t load the feed."
          retryLabel="Try again"
          onRetry={() => {
            void feed.refetch()
          }}
        />
      ) : feed.data.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Megaphone />}
            title="No news yet"
            description="Club announcements appear here."
          />
        </Card>
      ) : (
        <ul aria-label="Club news" className="flex flex-col gap-4">
          {feed.data.map((post) => (
            <li key={post.id}>
              <PostCard post={post} timeZone={org.timezone} />
            </li>
          ))}
        </ul>
      )}
    </AppPage>
  )
}
