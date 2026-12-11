import { Megaphone, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { useSession } from '@/features/auth/auth-context'
import { describeFeedError, type FeedPost } from '@/features/feed/api'
import { PostCard } from '@/features/feed/components/PostCard'
import { PostPanel } from '@/features/feed/components/PostPanel'
import { useFeed, useSetPostState } from '@/features/feed/hooks'

/** Console feed: post, edit, pin (owner/admin) and archive. Archived posts stay listed for staff. */
export function FeedPage() {
  const org = useCurrentOrg()
  const session = useSession()
  const canPost = org.role === 'owner' || org.role === 'admin' || org.role === 'staff'
  const isManager = org.role === 'owner' || org.role === 'admin'
  const feed = useFeed(org.orgId, true)
  const setState = useSetPostState(org.orgId)
  const [editing, setEditing] = useState<FeedPost | 'new' | null>(null)

  function change(post: FeedPost, c: { pinned: boolean } | { archived: boolean }, done: string) {
    setState.mutate(
      { id: post.id, change: c },
      {
        onSuccess: () => toast.success(done),
        onError: (e) => toast.error(describeFeedError(e)),
      },
    )
  }

  return (
    <AppPage
      title="Feed"
      subtitle="Announcements members see in the app. Pinned posts stay on top."
      actions={
        canPost ? (
          <Button
            onClick={() => {
              setEditing('new')
            }}
          >
            <Plus aria-hidden="true" />
            New post
          </Button>
        ) : null
      }
    >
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
            title="No posts yet"
            description={
              canPost ? 'Post your first announcement for members.' : 'The club hasn’t posted yet.'
            }
          />
        </Card>
      ) : (
        <ul aria-label="Posts" className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          {feed.data.map((post) => {
            const mine = post.authorId === session.user.id
            const name = post.title ?? 'post'
            return (
              <li key={post.id}>
                <PostCard
                  post={post}
                  timeZone={org.timezone}
                  actions={
                    <div className="flex flex-wrap gap-1">
                      {!post.archived && (isManager || (canPost && mine)) ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit ${name}`}
                          onClick={() => {
                            setEditing(post)
                          }}
                        >
                          Edit
                        </Button>
                      ) : null}
                      {isManager && !post.archived ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={setState.isPending}
                          aria-label={`${post.pinned ? 'Unpin' : 'Pin'} ${name}`}
                          onClick={() => {
                            change(
                              post,
                              { pinned: !post.pinned },
                              post.pinned ? 'Post unpinned' : 'Post pinned',
                            )
                          }}
                        >
                          {post.pinned ? 'Unpin' : 'Pin'}
                        </Button>
                      ) : null}
                      {isManager || (canPost && mine) ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={setState.isPending}
                          aria-label={`${post.archived ? 'Restore' : 'Archive'} ${name}`}
                          onClick={() => {
                            change(
                              post,
                              { archived: !post.archived },
                              post.archived ? 'Post restored' : 'Post archived',
                            )
                          }}
                        >
                          {post.archived ? 'Restore' : 'Archive'}
                        </Button>
                      ) : null}
                    </div>
                  }
                />
              </li>
            )
          })}
        </ul>
      )}
      {editing !== null ? (
        <PostPanel
          orgId={org.orgId}
          post={editing === 'new' ? null : editing}
          onClose={() => {
            setEditing(null)
          }}
        />
      ) : null}
    </AppPage>
  )
}
