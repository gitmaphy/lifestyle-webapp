import { formatInTimeZone } from 'date-fns-tz'
import { Pin } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { photoUrl, type FeedPost } from '../api'
import { PostBody } from './PostBody'

/** One post: pinned label, title, photo (lazy, fixed 16:9 so nothing jumps), body, byline. */
export function PostCard({
  post,
  timeZone,
  actions,
}: {
  post: FeedPost
  timeZone: string
  actions?: ReactNode
}) {
  return (
    <Card>
      <article className="flex flex-col gap-3" aria-labelledby={`post-${post.id}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            {post.pinned ? (
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                <Pin aria-hidden="true" className="size-3" />
                Pinned
              </span>
            ) : null}
            {post.archived ? (
              <span className="inline-flex w-fit rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                Archived
              </span>
            ) : null}
            <h2 id={`post-${post.id}`} className="text-base font-semibold">
              {post.title ??
                `${post.authorName}, ${formatInTimeZone(post.createdAt, timeZone, 'MMM d')}`}
            </h2>
          </div>
          {actions}
        </div>
        {post.imagePath ? (
          <img
            src={photoUrl(post.imagePath)}
            alt={post.imageAlt ?? ''}
            loading="lazy"
            decoding="async"
            className="aspect-video w-full rounded-panel bg-surface-muted object-cover"
          />
        ) : null}
        <PostBody body={post.body} />
        <p className="text-xs text-muted-foreground">
          {post.authorName} · {formatInTimeZone(post.createdAt, timeZone, 'MMM d, yyyy')}
          {post.edited ? ' · edited' : ''}
        </p>
      </article>
    </Card>
  )
}
